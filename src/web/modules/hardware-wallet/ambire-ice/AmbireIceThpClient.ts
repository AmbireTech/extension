/// <reference types="w3c-web-usb" />
import { randomBytes } from 'crypto'

import { captureException } from '@common/config/analytics/CrashAnalytics.web'
import { isDev } from '@common/config/env'
import { thp, v2 } from '@trezor/protocol'
import { callThpMessage } from '@trezor/transport-common/lib/thp/call.js'

import { AMBIRE_ICE_APP_NAME, AMBIRE_ICE_HOST_NAME, isAmbireIceUsbDevice } from './constants'
import { createAmbireIceProtobuf } from './protobuf'
import { AmbireIcePairing } from './pairingStorage'

// The WebUSB interface Trezor firmware talks THP on (`TREZOR_USB_DESCRIPTORS` in @trezor/transport)
const USB_CONFIGURATION_ID = 1
const USB_INTERFACE_ID = 0
const USB_ENDPOINT_ID = 1
const USB_PACKET_SIZE = 64

/** The device's state in `HandshakeCompletionResponse` (STATE_* in the THP specification) */
const TREZOR_STATE = { UNPAIRED: 0, PAIRED: 1, PAIRED_AUTOCONNECT: 2 } as const
const CHANNEL_ALLOCATION_NONCE_SIZE_BYTES = 8
const CODE_ENTRY_CHALLENGE_SIZE_BYTES = 16
const PAIRING_CODE_LENGTH = 6

type ThpMessage = { type: string; message: any }

type HandshakeResult = {
  trezorState: number
  /** The host's static private key the handshake used: a known credential's or a new one */
  hostStaticKey: Buffer
  /** Hex, as the credential messages take it */
  hostStaticPublicKey: string
  /** The credential the device recognized this host by, if any */
  credential?: string
  /** Whether that credential lets the host connect without the user allowing it on the device */
  isAutoconnectCredential: boolean
}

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
  /**
   * Called with the credentials to keep: once the device was paired with a code, and when a
   * known host's credential is replaced with one that connects without asking
   */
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
 * The protocol pieces (framing, crypto, protobuf definitions) are Trezor's own MIT packages.
 * The steps of the connection follow the THP specification (`docs/common/thp/` in the
 * firmware). Trezor Connect isn't used, it doesn't know the T3T2 model yet.
 *
 * Works in an extension page and in the Chrome extension service worker (WebUSB is available
 * there since Chrome 118, but only for devices already allowed from a page).
 */
class AmbireIceThpClient {
  #options: AmbireIceThpClientOptions

  /** Trezor's firmware API and the THP messages, the ones the Ambire Ice is used for */
  #protobuf = createAmbireIceProtobuf()

  /** For messages on the channel, which all have a wire id. */
  #protobufEncoder = (name: string, data: Record<string, unknown>) => {
    const { messageType, message } = this.#protobuf.encode(name, data)
    if (messageType < 0) throw new Error(`Ambire Ice: ${name} has no wire id`)

    return { messageType, message }
  }

  #protobufDecoder = (messageType: number | string, data: Buffer) =>
    this.#protobuf.decode(messageType, data)

  #device: USBDevice | null = null

  /**
   * The read the device hasn't answered yet. Reads get abandoned when THP retransmits after
   * a timeout, and the device answers them later, so the next read takes over the same one
   * instead of starting a second one that would get the packet after.
   */
  #pendingTransferIn: Promise<USBInTransferResult> | null = null

  /** The channel's sequence bits, nonces and keys that `@trezor/protocol` encrypts with */
  #thpState: InstanceType<typeof thp.ThpState> | null = null

  /** Whether the channel is through the handshake and pairing, ready for the firmware API */
  #isChannelOpen = false

  /** Whether the device waits for the user to confirm or reject on it (a `ButtonAck` is pending) */
  #isAwaitingConfirmation = false

  #hasSession = false

  /**
   * Whether the user declined on the device to let Ambire connect without asking. Not asked
   * again until the background restarts, so declining doesn't cost a prompt on every connection.
   */
  #isAutoconnectDeclined = false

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
    this.#isAwaitingConfirmation = false
    this.#isChannelOpen = false
    this.#hasSession = false
    await this.#closeDevice()
  }

  /**
   * Rejects the request the device asks the user to confirm, as rejecting it on the device
   * does: the pending call fails with `Failure_ActionCancelled` and the channel stays open.
   * Does nothing when the device isn't waiting for the user, e.g. a request still waiting
   * for its turn, or between the messages of a multi-message flow (EIP-712, transaction data).
   */
  async cancel() {
    const thpState = this.#thpState
    if (!this.#isAwaitingConfirmation || !thpState || !this.#device?.opened) return
    // One `Cancel` per confirmation, even when cleanups run at once (e.g. two signers of the
    // same device): a second one would count another message and leave the channel out of sync
    this.#isAwaitingConfirmation = false

    // As Trezor Connect does it (`DeviceCurrentSession.callLoop`). The pending `ButtonAck` is
    // counted only once its answer arrives, so the first sync counts it, and `Cancel` goes with
    // the sequence bit and nonce after it. The second sync counts `Cancel` itself, and `#call`
    // then skips counting `ButtonAck` again, as the nonce moved meanwhile.
    thpState.sync('send', 'Cancel')
    const bytes = thp.encode({
      messageName: 'Cancel',
      data: {},
      thpState,
      protobufEncoder: this.#protobufEncoder
    })
    const [, continuationHeader] = v2.getHeaders(bytes)
    // Written without reading the device's ACK: the pending `ButtonAck` read gets the ACK and
    // skips it, then gets the `Failure`. Reading here too would take packets from that read.
    try {
      for (const packet of toUsbPackets(bytes, continuationHeader)) {
        const result = await this.#apiWrite(packet)
        if (!result.success) throw new Error(`Ambire Ice: Cancel failed (${result.error.code})`)
      }
    } catch (error) {
      // The sequence bits now count a `Cancel` the device may not have, start over next time
      await this.reset()
      throw error
    }
    thpState.sync('send', 'Cancel')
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
      // `INTERFACE_DATA_TRANSFER` in @trezor/transport-common
      return {
        success: false as const,
        error: { code: 'A transfer error has occurred.' as const }
      }
    }

    return { success: true as const, payload: undefined }
  }

  #apiRead = async ({ signal }: { signal?: AbortSignal } = {}) => {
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
      apiWrite: this.#apiWrite,
      apiRead: this.#apiRead
    })
    if (!result.success) {
      const { code, message } = result.error
      throw new Error(`Ambire Ice: ${name} failed (${code}${message ? `: ${message}` : ''})`)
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
      this.#isAwaitingConfirmation = true
      try {
        response = await this.#call('ButtonAck', {})
      } finally {
        this.#isAwaitingConfirmation = false
      }
    }

    return response
  }

  /**
   * Opens the encrypted channel, following "Connection process" in the THP specification
   * (`docs/common/thp/specification.md` in the firmware): allocates a channel, runs the
   * handshake, pairs if the device doesn't know this host yet, then ends with `ThpEndRequest`.
   */
  async #ensureChannel() {
    await this.#openDevice()
    if (this.#isChannelOpen) return

    this.#thpState = new thp.ThpState()
    this.#hasSession = false
    const pairingMethods = await this.#allocateChannel()
    const handshake = await this.#runHandshake()
    await this.#authenticateHost(handshake, pairingMethods)
    this.#isChannelOpen = true
  }

  async #ensureSession() {
    await this.#ensureChannel()
    if (this.#hasSession) return

    const { message: features } = await this.#callAndAckButtons('GetFeatures', {})
    this.#deviceId = features.device_id ?? ''
    this.#thpState!.createNewSessionId()
    // With a passphrase turned on, it's typed in Ambire or on the device's touchscreen (the
    // user picks, like in Trezor Suite). A device set to take it only on its touchscreen
    // rejects one sent by Ambire, so then it isn't asked for in Ambire.
    let sessionPassphrase: { passphrase: string } | { on_device: true } = { passphrase: '' }
    if (features.passphrase_always_on_device) {
      sessionPassphrase = { on_device: true }
    } else if (features.passphrase_protection) {
      const thpState = this.#thpState
      const answer = (await this.#options.getPassphrase?.()) ?? { onDevice: true }
      // Unplugging the device while the user answers drops the channel (see `reset`)
      if (this.#thpState !== thpState) {
        throw new Error('Your Ambire Ice was disconnected. Plug it in and try again.')
      }
      sessionPassphrase = 'onDevice' in answer ? { on_device: true } : answer
    }
    await this.#callAndAckButtons('ThpCreateNewSession', sessionPassphrase)
    this.#hasSession = true
  }

  /**
   * Allocation layer: asks for a channel of this host's own on the broadcast channel, with a
   * random nonce the answer has to repeat. Returns the pairing methods the device offers.
   */
  async #allocateChannel() {
    const thpState = this.#thpState!
    thpState.setChannel(thp.constants.THP_DEFAULT_CHANNEL)

    const nonce = randomBytes(CHANNEL_ALLOCATION_NONCE_SIZE_BYTES)
    const { message: allocation } = await this.#call('ThpCreateChannelRequest', { nonce })
    if (!nonce.equals(allocation.nonce)) {
      throw new Error('Ambire Ice: the device answered a different channel request')
    }

    thpState.setChannel(allocation.channel)
    // The hash of the device's properties, which the handshake hash starts from
    thpState.updateHandshakeCredentials({ handshakeHash: allocation.handshakeHash })

    return (allocation.properties.pairing_methods ?? []).map(thp.getThpPairingMethod)
  }

  /**
   * Handshake phase (Noise XX, host states HH0 to HH3): `@trezor/protocol` does the
   * cryptography. For a device this host has a credential from, it uses the static key the
   * credential was issued for and sends the credential, so the device can recognize the host.
   */
  async #runHandshake(): Promise<HandshakeResult> {
    const thpState = this.#thpState!
    const pairing = await this.#options.getPairing()
    // Trezor's packages keep the host's static key on each credential, Ambire stores it once
    const knownCredentials = pairing
      ? pairing.credentials.map((credentials) => ({
          ...credentials,
          host_static_key: pairing.staticKey
        }))
      : []
    const hostEphemeralKeys = thp.getCurve25519KeyPair(randomBytes(32))
    // The user is waiting to use the device, so a locked one asks for its PIN right away
    const tryToUnlock = 1

    const { message: initiation } = await this.#call('ThpHandshakeInitRequest', {
      key: hostEphemeralKeys.publicKey,
      tryToUnlock
    })
    const noise = thp.handleHandshakeInit({
      handshakeInitResponse: initiation,
      thpState,
      hostEphemeralKeys,
      knownCredentials,
      tryToUnlock,
      // The handshake's own payload has no wire id, only its bytes are used
      protobufEncoder: (name, data) => this.#protobuf.encode(name, data)
    })
    // The keys that encrypt the requests and the responses from now on, and the final
    // handshake hash, which pairing builds on
    thpState.updateHandshakeCredentials({
      handshakeHash: noise.handshakeHash,
      hostKey: noise.hostKey,
      trezorKey: noise.trezorKey
    })

    const { message: completion } = await this.#call('ThpHandshakeCompletionRequest', {
      hostPubkey: noise.hostEncryptedStaticPubkey,
      encryptedPayload: noise.encryptedPayload
    })

    const credential = noise.credentials?.credential
    return {
      trezorState: completion.state,
      hostStaticKey: noise.staticKey,
      hostStaticPublicKey: noise.hostStaticKeys.publicKey.toString('hex'),
      credential,
      isAutoconnectCredential: !!pairing?.credentials.find((c) => c.credential === credential)
        ?.autoconnect
    }
  }

  /**
   * After the handshake, by the state the device reports: an autoconnect host is done, a known
   * host gets confirmed by the user on the device, and a new one pairs with a code.
   */
  async #authenticateHost(handshake: HandshakeResult, pairingMethods: number[]) {
    if (handshake.trezorState === TREZOR_STATE.PAIRED_AUTOCONNECT) {
      await this.#callAndAckButtons('ThpEndRequest', {})
      return
    }
    if (handshake.trezorState === TREZOR_STATE.PAIRED) {
      await this.#confirmKnownHost(handshake)
      return
    }

    await this.#pairNewHost(handshake, pairingMethods)
  }

  /**
   * Credential phase for a host the device knows. With an autoconnect credential the device
   * connects without asking. Otherwise it asks the user to allow the connection, and this time
   * also to let Ambire connect without asking from now on: the credential it then issues
   * replaces the stored one. Without that, every first connection after the device powers on
   * is a "Connect?" prompt of its own, and the device goes back to its homescreen before the
   * request the user is waiting for. If the user declines that (or the device refuses it), the
   * connection goes on with the stored credential: the device keeps the channel and asks to
   * allow the connection again.
   */
  async #confirmKnownHost(handshake: HandshakeResult) {
    if (!handshake.isAutoconnectCredential && !this.#isAutoconnectDeclined) {
      try {
        await this.#requestAutoconnectCredential(handshake)
      } catch (error) {
        if (!(error instanceof AmbireIceDeviceError)) throw error
        if (error.code !== 'Failure_ActionCancelled') {
          console.error('Ambire Ice: the device refused an autoconnect credential', error)
          captureException(error)
        }
        this.#isAutoconnectDeclined = true
      }
    }
    await this.#callAndAckButtons('ThpEndRequest', {})
  }

  /**
   * Asks the device for a credential that connects without the user allowing it, and stores it
   * in place of this device's current one.
   */
  async #requestAutoconnectCredential({
    hostStaticKey,
    hostStaticPublicKey,
    credential
  }: HandshakeResult) {
    const { message: issued } = await this.#callAndAckButtons('ThpCredentialRequest', {
      autoconnect: true,
      host_static_public_key: hostStaticPublicKey,
      credential
    })
    const pairing = await this.#options.getPairing()
    const otherDevices = (pairing?.credentials ?? []).filter(
      (c) => c.trezor_static_public_key !== issued.trezor_static_public_key
    )
    await this.#options.onPaired?.({
      staticKey: hostStaticKey.toString('hex'),
      credentials: [
        ...otherDevices,
        {
          trezor_static_public_key: issued.trezor_static_public_key,
          credential: issued.credential,
          autoconnect: true
        }
      ]
    })
  }

  /**
   * Pairing phase (host states HP0 to HP5) with the code the device shows, then the credential
   * phase, where the device issues a credential the host keeps to skip the code next time.
   */
  async #pairNewHost(handshake: HandshakeResult, pairingMethods: number[]) {
    const pairingMethod = this.#selectPairingMethod(pairingMethods)
    // The device asks the user to approve the pairing (ThpPairingRequestApproved)
    await this.#callAndAckButtons('ThpPairingRequest', {
      host_name: AMBIRE_ICE_HOST_NAME,
      app_name: AMBIRE_ICE_APP_NAME
    })
    const { type: answer, message } = await this.#callAndAckButtons('ThpSelectMethod', {
      selected_pairing_method: pairingMethod
    })
    // Skipped pairing (debug firmware only): the device ends the pairing itself, and there
    // are no credentials to keep
    if (answer === 'ThpEndResponse') return
    if (answer !== 'ThpCodeEntryCommitment') {
      throw new Error(`Ambire Ice: unexpected pairing answer ${answer}`)
    }

    await this.#enterPairingCode(Buffer.from(message.commitment, 'hex'))

    const { message: issued } = await this.#callAndAckButtons('ThpCredentialRequest', {
      autoconnect: false,
      host_static_public_key: handshake.hostStaticPublicKey
    })
    await this.#options.onPaired?.({
      staticKey: handshake.hostStaticKey.toString('hex'),
      credentials: [
        {
          trezor_static_public_key: issued.trezor_static_public_key,
          credential: issued.credential,
          autoconnect: false
        }
      ]
    })
    await this.#callAndAckButtons('ThpEndRequest', {})
  }

  #selectPairingMethod(pairingMethods: number[]) {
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

    throw new Error(
      'Your Ambire Ice needs to be paired with Ambire first. Connect it from the import screen, choose Ambire Ice and enter the code it shows.'
    )
  }

  /**
   * Code entry (host states HP2 to HP5): the device has committed to a secret, the host
   * answers with a random challenge, then both sides run CPace on the code the user types.
   * Last, the device reveals the secret, and the code has to follow from it and the challenge.
   */
  async #enterPairingCode(commitment: Buffer) {
    const thpState = this.#thpState!
    const challenge = randomBytes(CODE_ENTRY_CHALLENGE_SIZE_BYTES)
    const { message: trezorCpace } = await this.#callAndAckButtons('ThpCodeEntryChallenge', {
      challenge: challenge.toString('hex')
    })

    const code = (await this.#options.requestPairingCode!()).trim()
    if (code.length !== PAIRING_CODE_LENGTH) throw new Error('The pairing code has 6 digits.')

    const { handshakeHash } = thpState.handshakeCredentials!
    const cpaceHostKeys = thp.getCpaceHostKeys(Buffer.from(code, 'ascii'), handshakeHash)
    const tag = thp.getSharedSecret(
      Buffer.from(trezorCpace.cpace_trezor_public_key, 'hex'),
      cpaceHostKeys.privateKey
    )
    const { message: revealed } = await this.#callAndAckButtons('ThpCodeEntryCpaceHostTag', {
      cpace_host_public_key: cpaceHostKeys.publicKey.toString('hex'),
      tag: tag.toString('hex')
    })

    // The secret matches the commitment the device made before it saw the challenge, and the
    // code follows from both. So a device in the middle couldn't have picked a code to match.
    thpState.updateHandshakeCredentials({
      handshakeCommitment: commitment,
      codeEntryChallenge: challenge
    })
    thp.validateCodeEntryTag(thpState.handshakeCredentials!, code, revealed.secret)
  }
}

export default AmbireIceThpClient
