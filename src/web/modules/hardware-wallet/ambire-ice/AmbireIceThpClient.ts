/// <reference types="w3c-web-usb" />
import { randomBytes } from 'crypto'

import { isDev } from '@common/config/env'
import messagesJson from '@trezor/protobuf/messages.json'
import { thp, v2 } from '@trezor/protocol'
import { callThpMessage } from '@trezor/transport/lib/thp'

import { AMBIRE_ICE_APP_NAME, AMBIRE_ICE_HOST_NAME, isAmbireIceUsbDevice } from './constants'
import { AmbireIcePairing } from './pairingStorage'
import TrezorProtobufCodec from './TrezorProtobufCodec'

// The WebUSB interface Trezor firmware talks THP on (`TREZOR_USB_DESCRIPTORS` in @trezor/transport)
const USB_CONFIGURATION_ID = 1
const USB_INTERFACE_ID = 0
const USB_ENDPOINT_ID = 1
const USB_PACKET_SIZE = 64

// THP handshake completion states (`ThpHandshakeCompletionResponse.state`)
const HANDSHAKE_STATE_PAIRED_AUTOCONNECT = 2

type ThpMessage = { type: string; message: any }

/**
 * Splits an encoded message into USB packets: the first starts with the message's own header,
 * the others with the continuation header (as `createChunks` in @trezor/transport does).
 */
const toUsbPackets = (bytes: Buffer, continuationHeader: Buffer) => {
  if (bytes.byteLength <= USB_PACKET_SIZE) {
    const packet = Buffer.alloc(USB_PACKET_SIZE)
    bytes.copy(packet)
    return [packet]
  }

  const packets = [bytes.subarray(0, USB_PACKET_SIZE)]
  let position = USB_PACKET_SIZE
  while (position < bytes.byteLength) {
    const sliceEnd = Math.min(
      position + USB_PACKET_SIZE - continuationHeader.byteLength,
      bytes.byteLength
    )
    const packet = Buffer.alloc(USB_PACKET_SIZE)
    Buffer.concat([continuationHeader, bytes.subarray(position, sliceEnd)]).copy(packet)
    packets.push(packet)
    position = sliceEnd
  }

  return packets
}

/** A `Failure` (or a `ThpError`) the device answered with. */
export class AmbireIceDeviceError extends Error {
  code: string

  constructor(code: string, message: string) {
    super(message)
    this.code = code
  }
}

/** `code` of the error a connection fails with when the device isn't paired with this browser */
export const AMBIRE_ICE_PAIRING_REQUIRED = 'AmbireIce_PairingRequired'

/**
 * The device doesn't know this browser (never paired, or wiped since) and no one can type the
 * code it would show. Not an `AmbireIceDeviceError`: the half-made channel is dropped.
 */
export class AmbireIcePairingRequiredError extends Error {
  code = AMBIRE_ICE_PAIRING_REQUIRED

  constructor() {
    super('Your Ambire Ice needs to be paired with Ambire first.')
  }
}

export type AmbireIceThpClientOptions = {
  /** The device to talk to. By default, the first Ambire Ice the browser allowed Ambire to use */
  getDevice?: () => Promise<USBDevice | undefined>
  /** Pairing credentials from an earlier pairing, used to connect without the pairing code */
  getPairing: () => Promise<AmbireIcePairing | null>
  /**
   * Asks how to give the passphrase of a new session when the device has passphrase protection
   * on: typed in Ambire, or on the device. Without it, it's typed on the device.
   */
  getPassphrase?: () => Promise<{ passphrase: string } | { onDevice: true }>
  /** Called with new credentials once the device was paired with a code */
  onPaired?: (pairing: AmbireIcePairing) => Promise<void>
  /**
   * Asks the user for the 6-digit code the device shows while pairing. Without it, a device
   * that isn't paired yet can't be connected to (except a debug build, see `#selectPairingMethod`).
   */
  requestPairingCode?: () => Promise<string>
}

const getFirstAuthorizedAmbireIce = async () => {
  if (!navigator.usb) return undefined

  const devices = await navigator.usb.getDevices()
  return devices.find(isAmbireIceUsbDevice)
}

const rejectWhenAborted = <T>(promise: Promise<T>, signal?: AbortSignal) => {
  if (!signal) return promise

  return new Promise<T>((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason)
      return
    }
    const onAbort = () => reject(signal.reason)
    signal.addEventListener('abort', onAbort, { once: true })
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort))
  })
}

/**
 * Talks to an Ambire Ice over WebUSB with Trezor's Host Protocol (THP), the encrypted
 * protocol Trezor firmware uses on the T3T2 model: it creates a channel, runs the Noise
 * handshake, pairs (with the code the device shows, once) and opens a session, then sends
 * the protobuf messages of Trezor's firmware API over it.
 *
 * The protocol pieces (framing, crypto, protobuf definitions) are Trezor's own packages, as
 * Trezor Connect uses them; this replaces only Trezor Connect's device handling, which doesn't
 * know the T3T2 model yet.
 *
 * Works in an extension page and in the Chrome extension service worker (WebUSB is available
 * there since Chrome 118, but only for devices already allowed from a page).
 */
class AmbireIceThpClient {
  #options: AmbireIceThpClientOptions

  /**
   * Trezor's firmware API and the THP messages. Not `@trezor/protobuf`, which compiles messages
   * with `new Function`, which the extension's Content Security Policy forbids.
   */
  #codec = new TrezorProtobufCodec([messagesJson as any, thp.getProtobufDefinitions() as any])

  /** For messages on the channel, which all have a wire id. */
  #protobufEncoder = (name: string, data: Record<string, unknown>) => {
    const { messageType, message } = this.#codec.encodeMessage(name, data)
    if (typeof messageType !== 'number') throw new Error(`Ambire Ice: ${name} has no wire id`)

    return { messageType, message }
  }

  #protobufDecoder = (messageType: number | string, data: Buffer) =>
    this.#codec.decodeMessage(messageType, data)

  #device: USBDevice | null = null

  /**
   * The read the device hasn't answered yet. Reads get abandoned when THP retransmits after
   * a timeout, and the device answers them later, so the next read takes over the same one
   * instead of starting a second one that would get the packet after.
   */
  #pendingTransferIn: Promise<USBInTransferResult> | null = null

  #thpState: InstanceType<typeof thp.ThpState> | null = null

  #hasSession = false

  #deviceId = ''

  /** Runs one device operation at a time, as the device can't answer two at once */
  #queue: Promise<unknown> = Promise.resolve()

  constructor(options: AmbireIceThpClientOptions) {
    this.#options = options
  }

  /**
   * The id of the connected device (`Features.device_id`, what Trezor Connect reports as the
   * device's id), read when a session is created. Empty until the first session.
   */
  get deviceId() {
    return this.#deviceId
  }

  /** Pairs with the device (asking for the code it shows) and stores the credentials. */
  pair() {
    return this.#runExclusive(() => this.#ensureChannel())
  }

  /**
   * Sends a message in a session (created on the first call), acknowledging the button
   * requests the device sends while the user confirms on it, and returns its final answer.
   */
  typedCall(name: string, expectedTypes: string[], data: Record<string, unknown>) {
    return this.#runExclusive(async () => {
      await this.#ensureSession()

      const response = await this.#callAndAckButtons(name, data)
      if (!expectedTypes.includes(response.type)) {
        throw new Error(
          `The Ambire Ice answered ${name} with ${response.type}, expected ${expectedTypes.join(
            ' or '
          )}`
        )
      }

      return response
    })
  }

  /**
   * Forgets the channel and the session, so the next call connects from scratch. The device
   * keeps the pairing, so connecting again doesn't ask for the code.
   */
  async reset() {
    this.#thpState = null
    this.#hasSession = false
    await this.#closeDevice()
  }

  #runExclusive<T>(operation: () => Promise<T>): Promise<T> {
    const run = this.#queue.then(async () => {
      try {
        return await operation()
      } catch (error) {
        // A failed call can leave the channel out of sync (e.g. a missed packet), start over
        // next time. A device rejection is a normal answer and keeps the channel.
        if (!(error instanceof AmbireIceDeviceError)) await this.reset()
        throw error
      } finally {
        // Others (Trezor Connect, the pairing page, trezorctl) can open the device in between,
        // the device keeps the channel and the session while the USB interface is released
        await this.#closeDevice()
      }
    })
    this.#queue = run.catch(() => {})

    return run
  }

  async #openDevice() {
    if (this.#device?.opened) return this.#device

    const device = await (this.#options.getDevice ?? getFirstAuthorizedAmbireIce)()
    if (!device) {
      throw new Error(
        "Your Ambire Ice isn't connected, or Ambire isn't allowed to use it. Plug it in, unlock it and connect it from the import screen."
      )
    }

    await device.open()
    if (device.configuration?.configurationValue !== USB_CONFIGURATION_ID) {
      await device.selectConfiguration(USB_CONFIGURATION_ID)
    }
    await device.claimInterface(USB_INTERFACE_ID)
    this.#device = device

    return device
  }

  async #closeDevice() {
    const device = this.#device
    this.#device = null
    this.#pendingTransferIn = null
    if (!device?.opened) return

    try {
      await device.close()
    } catch (error) {
      // Unplugged in the meantime, nothing to release
      console.error('Ambire Ice: failed to close the USB device', error)
    }
  }

  #apiWrite = async (chunk: Buffer) => {
    const packet = new Uint8Array(USB_PACKET_SIZE)
    packet.set(chunk)
    const result = await this.#device!.transferOut(USB_ENDPOINT_ID, packet)
    if (result.status !== 'ok') {
      return { success: false as const, error: 'A transfer error has occurred.' as const }
    }

    return { success: true as const, payload: undefined }
  }

  #apiRead = async (signal?: AbortSignal) => {
    if (!this.#pendingTransferIn) {
      this.#pendingTransferIn = this.#device!.transferIn(USB_ENDPOINT_ID, USB_PACKET_SIZE)
    }
    const result = await rejectWhenAborted(this.#pendingTransferIn, signal)
    this.#pendingTransferIn = null

    if (!result.data?.byteLength) return { success: true as const, payload: Buffer.alloc(0) }

    return { success: true as const, payload: Buffer.from(result.data.buffer) }
  }

  /** Sends one message on the channel and returns the device's answer. */
  async #call(name: string, data: Record<string, unknown>): Promise<ThpMessage> {
    const thpState = this.#thpState!
    const bytes = thp.encode({
      messageName: name,
      data,
      thpState,
      protobufEncoder: this.#protobufEncoder
    })
    const [, continuationHeader] = v2.getHeaders(bytes)
    const chunks = toUsbPackets(bytes, continuationHeader)
    const prevNonce = thpState.sendNonce

    const result = await callThpMessage({
      thpState,
      chunks,
      apiWrite: this.#apiWrite as any,
      apiRead: this.#apiRead as any
    })
    if (!result.success) {
      throw new Error(
        `Ambire Ice: ${name} failed (${result.error}${result.message ? `: ${result.message}` : ''})`
      )
    }

    if (prevNonce === thpState.sendNonce) thpState.sync('send', name)
    const response = thp.decode(
      result.payload as any,
      this.#protobufDecoder as any,
      thpState
    ) as ThpMessage
    thpState.sync('recv', response.type)

    if (response.type === 'ThpError' || response.type === 'Failure') {
      const { code, message } = response.message
      throw new AmbireIceDeviceError(code || 'Failure_UnknownCode', message || code)
    }

    return response
  }

  async #callAndAckButtons(name: string, data: Record<string, unknown>) {
    let response = await this.#call(name, data)
    while (response.type === 'ButtonRequest') {
      response = await this.#call('ButtonAck', {})
    }

    return response
  }

  async #ensureChannel() {
    await this.#openDevice()
    if (this.#thpState?.phase === 'paired') return

    this.#thpState = new thp.ThpState()
    this.#hasSession = false
    await this.#createChannel()
    await this.#handshake()
    if (this.#thpState.phase !== 'paired') await this.#pairOrConfirmCredentials()
  }

  async #ensureSession() {
    await this.#ensureChannel()
    if (this.#hasSession) return

    const { message: features } = await this.#callAndAckButtons('GetFeatures', {})
    this.#deviceId = features.device_id ?? ''
    this.#thpState!.createNewSessionId()
    // With a passphrase turned on, it's typed in Ambire or on the device's touchscreen (the
    // user picks, like in Trezor Suite)
    let sessionPassphrase: { passphrase: string } | { on_device: true } = { passphrase: '' }
    if (features.passphrase_protection) {
      const answer = (await this.#options.getPassphrase?.()) ?? { onDevice: true }
      sessionPassphrase = 'onDevice' in answer ? { on_device: true } : answer
    }
    await this.#callAndAckButtons('ThpCreateNewSession', sessionPassphrase)
    this.#hasSession = true
  }

  async #createChannel() {
    const thpState = this.#thpState!
    thpState.setChannel(thp.constants.THP_DEFAULT_CHANNEL)

    const nonce = randomBytes(8)
    const { message } = await this.#call('ThpCreateChannelRequest', { nonce })
    if (nonce.compare(message.nonce) !== 0) {
      throw new Error('Ambire Ice: the device answered a different channel request')
    }

    thpState.setThpProperties(message.properties)
    thpState.setChannel(message.channel)
    thpState.updateHandshakeCredentials({
      pairingMethods: (message.properties.pairing_methods || []).map(thp.getThpPairingMethod),
      handshakeHash: message.handshakeHash
    })
  }

  async #handshake() {
    const thpState = this.#thpState!
    const pairing = await this.#options.getPairing()
    const staticKey = pairing ? Buffer.from(pairing.staticKey, 'hex') : randomBytes(32)
    const hostStaticKeys = thp.getCurve25519KeyPair(staticKey)
    const hostEphemeralKeys = thp.getCurve25519KeyPair(randomBytes(32))
    // The user is waiting to use the device, so a locked one asks for its PIN right away
    const tryToUnlock = 1

    const { message: handshakeInitResponse } = await this.#call('ThpHandshakeInitRequest', {
      key: hostEphemeralKeys.publicKey,
      tryToUnlock
    })
    const handshake = thp.handleHandshakeInit({
      handshakeInitResponse,
      thpState,
      hostStaticKeys,
      hostEphemeralKeys,
      knownCredentials: pairing?.credentials ?? [],
      tryToUnlock,
      // The handshake's own payload has no wire id, only its bytes are used
      protobufEncoder: (name, data) => this.#codec.encodeMessage(name, data)
    })
    thpState.updateHandshakeCredentials({
      trezorEncryptedStaticPubkey: handshakeInitResponse.trezorEncryptedStaticPubkey,
      hostEncryptedStaticPubkey: handshake.hostEncryptedStaticPubkey,
      handshakeHash: handshake.handshakeHash,
      trezorKey: handshake.trezorKey,
      hostKey: handshake.hostKey,
      staticKey,
      hostStaticPublicKey: hostStaticKeys.publicKey
    })
    thpState.setPairingCredentials(handshake.allCredentials)

    const { message: completion } = await this.#call('ThpHandshakeCompletionRequest', {
      hostPubkey: handshake.hostEncryptedStaticPubkey,
      encryptedPayload: handshake.encryptedPayload
    })
    thpState.setIsPaired(completion.state !== 0)
    thpState.setPhase('pairing')

    if (completion.state === HANDSHAKE_STATE_PAIRED_AUTOCONNECT) {
      await this.#call('ThpEndRequest', {})
      thpState.setPhase('paired')
    }
  }

  async #pairOrConfirmCredentials() {
    const thpState = this.#thpState!

    if (thpState.isPaired) {
      // A known host: the device asks the user to allow the connection, no code needed
      await this.#callAndAckButtons('ThpCredentialRequest', {
        autoconnect: false,
        host_static_public_key: thpState.handshakeCredentials!.hostStaticPublicKey.toString('hex'),
        credential: thpState.pairingCredentials[0]?.credential
      })
      await this.#endPairing()
      return
    }

    const pairingMethod = this.#selectPairingMethod()
    thpState.setPairingMethod(pairingMethod)
    await this.#callAndAckButtons('ThpPairingRequest', {
      host_name: AMBIRE_ICE_HOST_NAME,
      app_name: AMBIRE_ICE_APP_NAME
    })
    const selectMethodResponse = await this.#callAndAckButtons('ThpSelectMethod', {
      selected_pairing_method: pairingMethod
    })

    if (selectMethodResponse.type === 'ThpEndResponse') {
      // Skipped pairing (debug firmware only): there are no credentials to keep
      thpState.setIsPaired(true)
      thpState.setPhase('paired')
      return
    }

    if (selectMethodResponse.type !== 'ThpCodeEntryCommitment') {
      throw new Error(`Ambire Ice: unexpected pairing answer ${selectMethodResponse.type}`)
    }

    await this.#pairWithCode(selectMethodResponse.message.commitment)

    const { message: credentials } = await this.#callAndAckButtons('ThpCredentialRequest', {
      autoconnect: false,
      host_static_public_key: thpState.handshakeCredentials!.hostStaticPublicKey.toString('hex')
    })
    thpState.setPairingCredentials([credentials])
    thpState.setIsPaired(true)
    await this.#options.onPaired?.({
      staticKey: thpState.handshakeCredentials!.staticKey.toString('hex'),
      credentials: [
        {
          trezor_static_public_key: credentials.trezor_static_public_key,
          credential: credentials.credential,
          autoconnect: false
        }
      ]
    })
    await this.#endPairing()
  }

  #selectPairingMethod() {
    const { pairingMethods } = this.#thpState!.handshakeCredentials!
    // Debug firmware builds offer to skip pairing, which saves typing a code on every
    // reconnect while developing. Release firmware offers only the code.
    if (isDev && pairingMethods.includes(thp.ThpPairingMethod.SkipPairing)) {
      return thp.ThpPairingMethod.SkipPairing
    }
    if (
      pairingMethods.includes(thp.ThpPairingMethod.CodeEntry) &&
      this.#options.requestPairingCode
    ) {
      return thp.ThpPairingMethod.CodeEntry
    }

    throw new AmbireIcePairingRequiredError()
  }

  async #pairWithCode(commitment: string) {
    const thpState = this.#thpState!
    const codeEntryChallenge = randomBytes(32)
    thpState.updateHandshakeCredentials({
      handshakeCommitment: Buffer.from(commitment, 'hex'),
      codeEntryChallenge
    })
    const { message: cpaceTrezor } = await this.#callAndAckButtons('ThpCodeEntryChallenge', {
      challenge: codeEntryChallenge.toString('hex')
    })
    thpState.updateHandshakeCredentials({
      trezorCpacePublicKey: Buffer.from(cpaceTrezor.cpace_trezor_public_key, 'hex')
    })

    const code = (await this.#options.requestPairingCode!()).trim()
    if (code.length !== 6) throw new Error('The pairing code has 6 digits.')

    const { handshakeHash, trezorCpacePublicKey } = thpState.handshakeCredentials!
    const hostKeys = thp.getCpaceHostKeys(Buffer.from(code, 'ascii'), handshakeHash)
    const { message: codeEntrySecret } = await this.#callAndAckButtons('ThpCodeEntryCpaceHostTag', {
      tag: thp.getSharedSecret(trezorCpacePublicKey, hostKeys.privateKey).toString('hex'),
      cpace_host_public_key: hostKeys.publicKey.toString('hex')
    })
    // Proves the device committed to the code before it learned the host's answer, so a
    // device in the middle couldn't have picked a code to match
    thp.validateCodeEntryTag(thpState.handshakeCredentials!, code, codeEntrySecret.secret)
  }

  async #endPairing() {
    await this.#callAndAckButtons('ThpEndRequest', {})
    this.#thpState!.setPhase('paired')
  }
}

export default AmbireIceThpClient
