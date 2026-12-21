import { Client as GridPlusSDKClient, Constants as GridPlusSDKConstants, Utils } from 'gridplus-sdk'
// TODO: Remove when migrating away from the Client API to the GridPlus functional API
import { Hash } from 'ox'

import ExternalSignerError from '@ambire-common/classes/ExternalSignerError'
import EventEmitter from '@ambire-common/controllers/eventEmitter/eventEmitter'
import { IEventEmitterRegistryController } from '@ambire-common/interfaces/eventEmitter'
import { Hex } from '@ambire-common/interfaces/hex'
import { ExternalKey, ExternalSignerController } from '@ambire-common/interfaces/keystore'
// TODO: Remove when migrating away from the Client API to the GridPlus functional API
import { RLP } from '@ethereumjs/rlp'

import {
  callLattice,
  getCustomRelayUrl,
  getLatticeErrorMessage,
  getLatticeResponseCode,
  isLatticeRequestFailure,
  isLatticeUnavailable,
  LATTICE_APP_NAME,
  LATTICE_ERROR_MESSAGES,
  LATTICE_RESPONSE_CODE,
  LatticeTimeoutError,
  normalizePairingCode,
  normalizeRelayUrl,
  PAIRING_CODE_LENGTH,
  PAIRING_CODE_LIFETIME_MS,
  withRelayHint
} from './latticePairing'
import {
  deriveLatticeSessionKey,
  LatticeSession,
  LatticeSessionStore,
  parseLatticeSession,
  serializeLatticeSession
} from './latticeSession'

export { GridPlusSDKConstants, Utils as GridPlusSDKUtils }

/** A reply to a UI request: `dispatchAndWait` resolves with `res` when `ok`, rejects with `error` otherwise */
type UiReply = { ok: true; res?: LatticeConnectResult } | { ok: false; error: string }

/** The reply `dispatchAndWait` waits for */
type UiRequestReply = UiReply & { requestId: string }

type LatticeControllerOptions = {
  /** Keeps the session of the paired Lattice, so a restart doesn't ask the user again */
  sessionStore: LatticeSessionStore
  /** Replies to a UI request made with `dispatchAndWait` */
  sendUiMessage: (reply: UiRequestReply) => void
  /** Reports an unexpected error to the crash reporting of the app the controller runs in */
  captureException: (error: unknown) => void
}

/**
 * Where connecting a Lattice1 got to:
 * - `paired`: connected, and the session is saved
 * - `needsCode`: the Lattice1 shows a pairing code to type in Ambire (see `submitPairingCode`)
 * - `noSavedSession`: there is no saved Lattice1 to reconnect, the user has to enter its
 *   device ID and password (see `connectWithCredentials`)
 */
export type LatticeConnectResult = 'paired' | 'needsCode' | 'noSavedSession'

/** A pairing that waits for the code shown on the Lattice1, as the UI sees it */
export type LatticePendingPairing = {
  /** Whether it reconnects the saved Lattice1, which needs only the code, or pairs with a device ID and password */
  isReconnect: boolean
  /**
   * When the Lattice1 started showing the current code, or null when it shows none (it closes
   * the code screen after a failed attempt) and the user needs a new one
   */
  codeShownAt: number | null
}

/**
 * What the signing window shows while a signature needs the Lattice1:
 * - `connecting`: connecting to it before signing
 * - `needsPairing`: waiting for the user to connect it (there is no saved Lattice1, or it no
 *   longer knows Ambire)
 * - `unavailable`: it didn't answer or takes no requests (e.g. it's off, offline or showing
 *   another screen), waiting for the user to try again
 */
export type LatticeSigningStatus = 'connecting' | 'needsPairing' | 'unavailable'

/** A pairing in progress, with the SDK client and the session key it pairs */
type Pairing = {
  client: GridPlusSDKClient
  isReconnect: boolean
  session: LatticeSession
}

const NO_PENDING_PAIRING_MESSAGE =
  'Your Lattice1 is no longer waiting for a code. Start connecting it again.'
const PAIRING_CANCELLED_MESSAGE = 'Connecting your Lattice1 was cancelled.'
const NOT_CONNECTED_FOR_ACCOUNT_LIST_MESSAGE =
  'Your Lattice1 is no longer connected to Ambire. Go back and connect it again.'
const NOT_CONNECTED_FOR_SIGNING_MESSAGE =
  'Your Lattice1 is no longer connected to Ambire. Please try signing again.'
const ANOTHER_SIGNATURE_WAITING_MESSAGE =
  'Another signature is waiting for your Lattice1 to connect. Finish or cancel it first.'
const CONNECTION_CHANGED_MESSAGE =
  'Your Lattice1 connection changed while connecting to it. Please try again.'
/** Shown when the user cancelled a signature, which isn't reported */
export const SIGNING_CANCELLED_MESSAGE = 'Signing with your Lattice1 was cancelled.'
const SIGNATURE_NOT_STARTED_MESSAGE =
  'Signing with your Lattice1 could not start. Please try signing again.'
const EARLIER_REQUEST_SHOWN_MESSAGE =
  'Your Lattice1 still shows an earlier signing request. Reject it on your Lattice1, then sign again.'
const REQUEST_SHOWN_MESSAGE =
  'Your Lattice1 shows a signing request. Approve or reject it on your Lattice1, then try again.'

/** Connecting failed because the Lattice1 is unavailable, see `isLatticeUnavailable` */
class LatticeUnavailableError extends ExternalSignerError {}

/**
 * One signature with the Lattice1, from `LatticeController.unlockForSignature` until
 * `endSignature`. Cancelling it (see `cancelSignature`) stops only this signature, not another
 * one using the Lattice1 at the same time (e.g. a message signed while a transaction connects).
 * Only signatures the controller started can send a request to the Lattice1, so a call from the
 * UI, which can't pass one, never can (see `signOnDevice`).
 */
export class LatticeSignature {
  /** Set once the signature is cancelled, so it never reaches the Lattice1 */
  isCancelled = false
}

/** An SDK client for the session, which talks to the Lattice1 once connected */
const createClient = ({
  appName,
  baseUrl,
  privKey
}: Pick<LatticeSession, 'appName' | 'baseUrl' | 'privKey'>) =>
  new GridPlusSDKClient({
    name: appName,
    baseUrl,
    // No `timeout`: gridplus-sdk 4.0.0 doesn't use it, every request has a fixed 60s timeout.
    // Ambire's own timeout for connecting and pairing is `LATTICE_REQUEST_TIMEOUT_MS`.
    privKey: Buffer.from(privKey, 'hex'),
    skipRetryOnWrongWallet: true
  })

class LatticeController extends EventEmitter implements ExternalSignerController {
  type = 'lattice'

  #sessionStore: LatticeSessionStore

  #sendUiMessage: LatticeControllerOptions['sendUiMessage']

  #captureException: LatticeControllerOptions['captureException']

  /**
   * The session of the connected Lattice1 while it isn't saved yet: before the wallet has a
   * password, or after saving failed. Saving is tried again on the next connect.
   */
  #unsavedSession: LatticeSession | null = null

  /** The pairing in progress, replaced by a new one and dropped once it ends */
  #pairing: Pairing | null = null

  /** The pairing that waits for a code, for the UI. Null when none waits */
  pendingPairing: LatticePendingPairing | null = null

  /**
   * A signature waiting for the user in the signing window, to connect the Lattice1 or to try
   * again once it's available. Resolved once a pairing completes or the user tries again,
   * rejected when the user cancels or signing ends.
   */
  #signingWait: {
    signature: LatticeSignature
    resolve: () => void
    reject: (error: ExternalSignerError) => void
  } | null = null

  /** What the signing window shows for the Lattice1, or null when signing doesn't need it */
  signingStatus: LatticeSigningStatus | null = null

  /**
   * How many times signing found the Lattice1 unavailable. The signing window compares it with
   * the count when the user tried again, to tell that trying again failed too, even when that
   * failed so fast that it never got the `connecting` status in between
   */
  signingUnavailableCount = 0

  /**
   * The address of the user's own relay the connected Lattice1 is reached through, null for the
   * GridPlus relay. Set with `#session`, so the signing window can ask the user to check it
   */
  customRelayUrl: string | null = null

  /**
   * The signatures in progress (see `LatticeSignature`), each with what fails its connects in
   * progress when it's cancelled. Several, as two signatures can connect at once
   */
  #signatures = new Map<LatticeSignature, Set<() => void>>()

  /**
   * Whether the Lattice1 shows a signing request, until it answers it: approved, rejected or timed
   * out. Also one whose signature was cancelled, as the Lattice1 can't take it off its screen, so
   * the signing window tells the user to reject it there too. Meanwhile nothing else is sent to
   * the Lattice1: a connect changes the session, so once the user answers the request, the SDK
   * would connect again and send it again by itself, and a second request would wait behind it
   */
  isRequestShown = false

  // Private, behind an accessor, so it is not part of the state sent to the UI (see
  // `EventEmitter.toJSON`): the SDK client holds the session key
  #walletSDK: GridPlusSDKClient | null = null

  get walletSDK(): GridPlusSDKClient | null {
    return this.#walletSDK
  }

  set walletSDK(walletSDK: GridPlusSDKClient | null) {
    this.#walletSDK = walletSDK
  }

  /** The session of the SDK client in `walletSDK`, set and cleared with it (see `#setSession`) */
  #session: LatticeSession | null = null

  #setSession(session: LatticeSession | null) {
    this.#session = session
    this.customRelayUrl = getCustomRelayUrl(session?.baseUrl)
  }

  /**
   * The latest connect sent with each SDK client, so a late answer to an older one leaves the
   * code screen alone (see `#closeUnwantedCodeScreen`)
   */
  #latestConnects = new WeakMap<GridPlusSDKClient, Promise<boolean>>()

  unlockedAccount: any

  deviceId = ''

  // There is only one Grid+ device
  deviceModel = 'lattice1'

  constructor(
    eventEmitterRegistry: IEventEmitterRegistryController | undefined,
    { sessionStore, sendUiMessage, captureException }: LatticeControllerOptions
  ) {
    super(eventEmitterRegistry)
    this.#sessionStore = sessionStore
    this.#sendUiMessage = sendUiMessage
    this.#captureException = captureException
    this._resetDefaults()
  }

  /**
   * Logs a failed request to the Lattice1 that the user isn't told about, and reports it when
   * Ambire doesn't know the error.
   */
  #logLatticeError(context: string, error: unknown) {
    console.warn(`LatticeController: ${context}`, error)
    if (!getLatticeErrorMessage(error).isExpected) this.#captureException(error)
  }

  /**
   * The error to show for a failed request to the Lattice1 through the relay at `relayUrl`, in
   * plain language. Errors Ambire doesn't know are reported, as the shown error can't carry the
   * original one.
   */
  #toLatticeError(error: unknown, relayUrl?: string): ExternalSignerError {
    if (error instanceof ExternalSignerError) return error

    const { message, isExpected } = getLatticeErrorMessage(error, relayUrl)
    if (!isExpected) this.#captureException(error)

    return new ExternalSignerError(message)
  }

  // Determine if we have a connection to the Lattice and an existing wallet UID
  // against which to make requests.
  isUnlocked() {
    const activeWallet = this._getCurrentWalletUID()
    // If the current wallet UID is different, it means that 1) The device has
    // changed or 2) The Lattice device is currently unlocked with different
    // (seed) wallet - the device itself can hold one (seed) wallet, and the
    // SafeCard connected can hold another (seed) wallet. In case of a mismatch,
    // we need to reconnect to the Lattice (treat it as locked).
    const walletDetailsExist = !!activeWallet && !!this.deviceId
    const isSameWallet = walletDetailsExist && activeWallet === this.deviceId

    return isSameWallet && !!this.walletSDK
  }

  /**
   * Connects the Lattice1 for signing. When there is no saved Lattice1, or it no longer knows
   * Ambire (e.g. Ambire was removed from its Permissions), the signing window asks the user to
   * connect it, and signing goes on once it is connected. When the Lattice1 is unavailable, the
   * signing window tells what to check and waits for the user to try again (see `signingStatus`).
   * Starts `signature`, which stays in progress until `endSignature`, and a cancel of it from now
   * on stops it before it reaches the Lattice1.
   */
  async unlockForSignature(signature: LatticeSignature) {
    // E.g. a call from the UI, which can't pass a signature
    if (!(signature instanceof LatticeSignature)) {
      throw new ExternalSignerError(SIGNATURE_NOT_STARTED_MESSAGE, { sendCrashReport: true })
    }
    // Cancelled before it started, e.g. while the account state loaded
    if (signature.isCancelled) throw new ExternalSignerError(SIGNING_CANCELLED_MESSAGE)
    // Before connecting, which the Lattice1 must not get while it shows a request
    if (this.isRequestShown) throw new ExternalSignerError(EARLIER_REQUEST_SHOWN_MESSAGE)
    // Refused before connecting, which could replace the code the other signature waits for
    if (this.#signingWait) {
      throw new ExternalSignerError(ANOTHER_SIGNATURE_WAITING_MESSAGE)
    }

    this.#signatures.set(signature, new Set())
    const wasUnlocked = this.isUnlocked()
    const isSessionPaired = await this.#reconnectForSigning(signature)
    if (isSessionPaired) return wasUnlocked ? 'ALREADY_UNLOCKED' : 'JUST_UNLOCKED'

    if (isSessionPaired === false) this.#waitForCodeWithCurrentSession()
    await this.#waitInSigningWindow('needsPairing', signature)

    // Connects once more before signing, as the Lattice Connector did. A transaction sent right
    // after pairing, without it, froze the Lattice1 (firmware 0.18.9) in the device tests
    const isPairedAfterPairing = await this.#reconnectForSigning(signature)
    if (!isPairedAfterPairing) {
      // Not paired, so the Lattice1 shows a code again, which nothing waits for
      if (this.walletSDK) void this.#closeCodeScreen(this.walletSDK)
      throw new ExternalSignerError(NOT_CONNECTED_FOR_SIGNING_MESSAGE)
    }

    return 'JUST_UNLOCKED'
  }

  /**
   * Connects the Lattice1 for the account list, which opens after the connect screen. Unlike
   * `unlockForSignature`, doesn't wait for the user to connect it: when the Lattice1 no longer
   * knows Ambire, going back to the connect screen reconnects it with only the code.
   */
  async connectForAccountList() {
    const isPaired = await this.#reconnect()
    if (isPaired) return

    if (isPaired === false) this.#waitForCodeWithCurrentSession()
    throw new ExternalSignerError(NOT_CONNECTED_FOR_ACCOUNT_LIST_MESSAGE)
  }

  /**
   * The Lattice1 no longer knows the current session (e.g. Ambire was removed from its
   * Permissions), and connecting just made it show a code. Waits for that code with the same
   * client, as connecting again while the code is shown makes the Lattice1 answer that it is
   * locked. The connect screen and the signing window then ask only for the code (see
   * `connectSavedLattice`).
   */
  #waitForCodeWithCurrentSession() {
    const client = this.walletSDK
    const session = this.#session
    if (!client || !session) return

    // Replaces a pairing from elsewhere, e.g. the connect screen in another window
    void this.#cancelPairing()
    // The client isn't paired, so it can't sign until the code is typed
    this._resetDefaults()
    this.#pairing = { client, isReconnect: true, session }
    this.pendingPairing = { isReconnect: true, codeShownAt: Date.now() }
    this.emitUpdate()
  }

  /** Whether a reconnect waits for a code the Lattice1 still shows */
  #isWaitingForReconnectCode() {
    const codeShownAt = this.pendingPairing?.codeShownAt
    if (!this.#pairing?.isReconnect || !codeShownAt) return false

    return Date.now() - codeShownAt < PAIRING_CODE_LIFETIME_MS
  }

  /**
   * Connects the current session, or the saved one after a restart. Gives whether the Lattice1
   * is paired with it, or null when there is no session. See `_connect` for `isStillWanted`.
   */
  async #reconnect(isStillWanted?: () => boolean): Promise<boolean | null> {
    // After a restart, use the saved session instead of asking the user again
    if (!this.walletSDK) await this.#restoreSession()
    if (!this.walletSDK) return null
    // E.g. the signature was cancelled while the saved session loaded. Nothing is sent then, as
    // the Lattice1 could show a code that nothing waits for
    if (isStillWanted && !isStillWanted()) return null

    // Even if unlocked, reconnect to the Lattice to ensure the correct wallet.
    // Otherwise, if the user has changed the active wallet, errors get thrown.
    const isPaired = await this._connect(isStillWanted)
    // E.g. paired on the first setup, before the wallet had a password
    if (isPaired && this.#unsavedSession) await this.#saveSession(this.#unsavedSession)

    return isPaired
  }

  /**
   * `#reconnect` for signing, which the signing window shows. When the Lattice1 is unavailable,
   * waits for the user to try again, then connects again, or fails once the user cancels.
   */
  async #reconnectForSigning(signature: LatticeSignature): Promise<boolean | null> {
    this.#setSigningStatus('connecting')
    try {
      // When the signature was cancelled meanwhile and the Lattice1 answers that it isn't paired,
      // nothing waits for the code it now shows, so its screen is closed. Unless a new signature
      // started meanwhile, which waits for that code (see `#closeUnwantedCodeScreen`)
      return await this.#unlessSigningCancelled(signature, () =>
        this.#reconnect(() => !signature.isCancelled)
      )
    } catch (error) {
      if (!(error instanceof LatticeUnavailableError)) throw error
    } finally {
      // Not while waiting for the user, which `#waitInSigningWindow` shows
      if (this.signingStatus === 'connecting') this.#setSigningStatus(null)
    }

    await this.#waitInSigningWindow('unavailable', signature)
    return this.#reconnectForSigning(signature)
  }

  /**
   * Gives what `connect` gives, or fails as soon as the user cancels the signature, instead of
   * waiting up to `LATTICE_REQUEST_TIMEOUT_MS` for a connect that is no longer needed. Doesn't
   * start `connect` once the signature is cancelled.
   */
  #unlessSigningCancelled<T>(signature: LatticeSignature, connect: () => Promise<T>): Promise<T> {
    const stopConnects = this.#signatures.get(signature)
    // Cancelled, or already ended
    if (signature.isCancelled || !stopConnects) {
      return Promise.reject(new ExternalSignerError(SIGNING_CANCELLED_MESSAGE))
    }

    const promise = connect()
    return new Promise<T>((resolve, reject) => {
      let isStopped = false
      const stopConnecting = () => {
        isStopped = true
        reject(new ExternalSignerError(SIGNING_CANCELLED_MESSAGE))
      }
      stopConnects.add(stopConnecting)
      // Once cancelled, the connect still ends in the background, and its result is dropped
      void promise
        .then(resolve, (error: unknown) => {
          if (isStopped) this.#logCancelledConnectError(error)
          else reject(error)
        })
        .finally(() => {
          stopConnects.delete(stopConnecting)
        })
    })
  }

  /**
   * Logs the error of a connect for a signature the user cancelled. An `ExternalSignerError` is
   * reported only when it asks to be: `_connect` already reported the errors Ambire doesn't know
   * before turning them into one, and the others (e.g. an unavailable Lattice1) are expected.
   * Any other error is a bug outside `_connect` (e.g. restoring the saved session), so reported
   */
  #logCancelledConnectError(error: unknown) {
    console.warn('LatticeController: connecting for a cancelled signature failed', error)
    if (!(error instanceof ExternalSignerError) || error.sendCrashReport) {
      this.#captureException(error)
    }
  }

  #setIsRequestShown(isRequestShown: boolean) {
    this.isRequestShown = isRequestShown
    this.emitUpdate()
  }

  #setSigningStatus(signingStatus: LatticeSigningStatus | null) {
    this.signingStatus = signingStatus
    this.emitUpdate()
  }

  /**
   * Creates the SDK session from the saved one, if there is one. Nothing is sent to the
   * device here - `unlockForSignature` connects right after, which tells if the Lattice still
   * knows it.
   */
  async #restoreSession() {
    const session = await this.#loadSavedSession()
    if (!session) return
    // A Lattice1 paired on the connect screen while the saved session was loading is newer
    if (this.walletSDK) return

    this.#setSession(session)
    this.walletSDK = createClient(session)
  }

  /**
   * The saved session, or null when there is none. A saved session that can't be read is
   * reported and removed.
   */
  async #loadSavedSession(): Promise<LatticeSession | null> {
    // Nothing can be saved before the wallet has a password
    if (!this.#sessionStore.isReady()) return null

    let savedSession: string | null
    try {
      savedSession = await this.#sessionStore.get()
    } catch (error) {
      // Reported here, as the error shown to the user can't carry the original one
      this.#captureException(error)
      throw new ExternalSignerError(
        'Could not load your saved Lattice1 connection. Please try again or contact Ambire support.'
      )
    }
    if (!savedSession) return null

    const session = parseLatticeSession(savedSession)
    if (!session) {
      this.#captureException(
        new Error('LatticeController: the saved Lattice session is not readable, removed it')
      )
      await this.#clearSavedSession()
      return null
    }

    return session
  }

  /**
   * Saves the session of the Lattice that was just connected. When it can't be saved yet (no
   * password) or saving fails, the user is still connected, and saving is tried again on the
   * next connect (see `#reconnect`). Only a restart before that asks to connect again.
   */
  async #saveSession(session: LatticeSession) {
    this.#unsavedSession = session
    if (!this.#sessionStore.isReady()) return

    try {
      await this.#sessionStore.set(serializeLatticeSession(session))
      // Unless another session replaced it while saving
      if (this.#unsavedSession === session) this.#unsavedSession = null
    } catch (error) {
      this.#captureException(error)
    }
  }

  async #clearSavedSession() {
    try {
      await this.#sessionStore.clear()
    } catch (error) {
      // Not cleared, it will be tried again the next time it fails to connect
      this.#captureException(error)
    }
  }

  /**
   * Reconnects the saved Lattice1, for the connect screen. When the Lattice1 no longer knows
   * Ambire (e.g. it was removed from its Permissions), it shows a code, and typing it is
   * enough to reconnect, as the saved session is paired again. Replies to `requestId` with a
   * `LatticeConnectResult`.
   */
  async connectSavedLattice(requestId?: string) {
    await this.#respond(requestId, async () => {
      // The code is already shown (e.g. signing found the Lattice1 no longer knows Ambire), and
      // connecting again would make the Lattice1 answer that it is locked
      if (this.#isWaitingForReconnectCode()) return 'needsCode'

      // Waits for the previous code screen to close, so closing it can't close the new one
      await this.#cancelPairing()
      const session = await this.#loadSavedSession()
      if (!session) return 'noSavedSession'

      return this.#startPairing({ client: createClient(session), isReconnect: true, session })
    })
  }

  /**
   * Connects the Lattice1 with its device ID and the password the user chose for Ambire, the
   * same ones the Lattice Connector asked for, so a Lattice1 paired before needs no code. The
   * password only derives the session key: it is never kept or saved. `relayUrl` is the
   * address of the user's own relay, saved with the session, or empty for the GridPlus relay.
   * Replaces the saved Lattice1 once paired. Replies to `requestId` with a `LatticeConnectResult`.
   */
  async connectWithCredentials(
    deviceId: string,
    password: string,
    relayUrl: string,
    requestId?: string
  ) {
    await this.#respond(requestId, async () => {
      // Only trimmed: the relay and the session key need the device ID as typed
      const trimmedDeviceId = deviceId.trim()
      if (!trimmedDeviceId) throw new ExternalSignerError('Enter the device ID of your Lattice1.')
      if (!password) {
        throw new ExternalSignerError(
          'Enter the password you use to connect your Lattice1 to Ambire.'
        )
      }
      const baseUrl = normalizeRelayUrl(relayUrl)
      if (!baseUrl) throw new ExternalSignerError(LATTICE_ERROR_MESSAGES.invalidRelayUrl)

      // Waits for the previous code screen to close, so closing it can't close the new one
      await this.#cancelPairing()
      const session: LatticeSession = {
        deviceId: trimmedDeviceId,
        privKey: deriveLatticeSessionKey(password, trimmedDeviceId).toString('hex'),
        baseUrl,
        appName: LATTICE_APP_NAME
      }

      return this.#startPairing({ client: createClient(session), isReconnect: false, session })
    })
  }

  /**
   * Pairs with the code the Lattice1 shows. After a wrong or expired code the Lattice1 closes
   * the code screen, so the user needs a new one (see `requestNewPairingCode`). Replies to
   * `requestId` with `paired`.
   */
  async submitPairingCode(code: string, requestId?: string) {
    await this.#respond(requestId, async () => {
      const pairing = this.#pairing
      if (!pairing) throw new ExternalSignerError(NO_PENDING_PAIRING_MESSAGE)

      const normalizedCode = normalizePairingCode(code)
      if (!normalizedCode) {
        throw new ExternalSignerError(
          `Enter the ${PAIRING_CODE_LENGTH}-character code shown on your Lattice1.`
        )
      }

      try {
        await callLattice(() => pairing.client.pair(normalizedCode))
      } catch (error) {
        // Paired by another call in the meantime, e.g. the code sent twice
        if (this.#isCompleted(pairing)) return 'paired'

        // `pair` marks the client paired once the Lattice1 accepts the code, then reads its
        // active wallet, which can still fail. The pairing is done then, and the active wallet
        // is read again on the next connect.
        if (pairing.client.isPaired) {
          this.#logLatticeError('paired, but could not read the active wallet', error)
        } else {
          if (getLatticeResponseCode(error) !== LATTICE_RESPONSE_CODE.pairFailed) {
            throw this.#toLatticeError(error, pairing.session.baseUrl)
          }

          // Only a failed pairing closes the code screen. After other errors (e.g. no answer
          // in time), the code may still be shown and can be sent again.
          this.#updatePendingPairing(pairing, { codeShownAt: null })
          throw new ExternalSignerError(
            pairing.isReconnect
              ? LATTICE_ERROR_MESSAGES.reconnectPairingFailed
              : LATTICE_ERROR_MESSAGES.pairingFailed
          )
        }
      }
      if (this.#isCompleted(pairing)) return 'paired'
      if (this.#pairing !== pairing) throw new ExternalSignerError(PAIRING_CANCELLED_MESSAGE)

      await this.#completePairing(pairing)
      return 'paired'
    })
  }

  /**
   * Makes the Lattice1 show a new pairing code, after the previous one failed or expired.
   * Replies to `requestId` with a `LatticeConnectResult`.
   */
  async requestNewPairingCode(requestId?: string) {
    await this.#respond(requestId, async () => {
      const pairing = this.#pairing
      if (!pairing) throw new ExternalSignerError(NO_PENDING_PAIRING_MESSAGE)

      return this.#connectPairing(pairing)
    })
  }

  /** Stops the pairing that waits for a code, e.g. when the user leaves the connect screen */
  cancelPairing(requestId?: string) {
    // Not waiting for the Lattice1 to close the code screen, which may not answer
    void this.#cancelPairing()
    this.#replyToRequest(requestId, { ok: true })
  }

  /** Connects again for the signature waiting for an unavailable Lattice1, when the user tries again */
  retrySigningConnection(requestId?: string) {
    // Not a signature waiting to pair, which goes on once paired, nor a second press while the
    // first one connects again
    if (this.signingStatus === 'unavailable') this.#settleSigningWait()
    this.#replyToRequest(requestId, { ok: true })
  }

  /**
   * Stops every signature in progress, e.g. when the signing window closes, or a transaction
   * starts signing. A signer stops only its own signature, with `cancelSignature`, which tells
   * what stopping does. A signature that starts later isn't stopped.
   */
  async signingCleanup() {
    this.#signatures.forEach((_stopConnects, signature) => this.cancelSignature(signature))
  }

  /**
   * Stops `signature`, when its signing is aborted. When it waits for the user it fails, and
   * while it is still being prepared (e.g. connecting) it is stopped before it reaches the
   * Lattice1. Other signatures in progress go on.
   * Not a request the Lattice1 already shows: it has no way to cancel it, so the request stays
   * there until the user rejects it or it times out. Like on a Ledger, signing in Ambire stops
   * anyway.
   */
  cancelSignature(signature: LatticeSignature) {
    if (!(signature instanceof LatticeSignature)) return

    signature.isCancelled = true
    const stopConnects = this.#signatures.get(signature)
    // No longer in progress: a connect for it doesn't start (see `#unlessSigningCancelled`)
    this.#signatures.delete(signature)
    stopConnects?.forEach((stopConnecting) => stopConnecting())
    if (this.#signingWait?.signature === signature) this.#stopSigningWait()
  }

  /** Ends `signature` once its signing is done, whether it signed or failed */
  endSignature(signature: LatticeSignature) {
    this.#signatures.delete(signature)
  }

  /**
   * Sends a signing request of `signature` to the Lattice1, which shows it until the user approves
   * or rejects it there, or the request times out. Every signing request goes through here, so
   * none is sent once the user cancelled the signature, nor for a signature that didn't start
   * with `unlockForSignature` (e.g. a call from the UI). Nor while the Lattice1 shows another
   * request (see `isRequestShown`), e.g. of a signature that connected before that one was sent.
   */
  async signOnDevice(
    signature: LatticeSignature,
    request: Parameters<GridPlusSDKClient['sign']>[0]
  ) {
    // Cancelled while it was being prepared, e.g. after connecting
    if (signature instanceof LatticeSignature && signature.isCancelled) {
      throw new ExternalSignerError(SIGNING_CANCELLED_MESSAGE)
    }
    if (!this.#signatures.has(signature)) {
      throw new ExternalSignerError(SIGNATURE_NOT_STARTED_MESSAGE, { sendCrashReport: true })
    }

    if (this.isRequestShown) throw new ExternalSignerError(EARLIER_REQUEST_SHOWN_MESSAGE)

    const client = this.walletSDK
    if (!client) {
      throw new ExternalSignerError(NOT_CONNECTED_FOR_SIGNING_MESSAGE, { sendCrashReport: true })
    }

    this.#setIsRequestShown(true)
    try {
      return await client.sign(request)
    } finally {
      this.#setIsRequestShown(false)
    }
  }

  /** Disconnects the Lattice1 and removes its saved session, for "Use another Lattice" */
  async forgetLattice(requestId?: string) {
    await this.#respond(requestId, async () => {
      void this.#cancelPairing()
      this._resetDefaults()
      this.emitUpdate()
      try {
        await this.#sessionStore.clear()
      } catch (error) {
        this.#captureException(error)
        throw new ExternalSignerError(
          'Could not remove the saved Lattice1. Please try again or contact Ambire support.'
        )
      }
    })
  }

  /** Starts a pairing, replacing any other. When the first connect fails, the pairing is dropped */
  async #startPairing(pairing: Pairing): Promise<LatticeConnectResult> {
    this.#pairing = pairing
    this.pendingPairing = null
    try {
      return await this.#connectPairing(pairing)
    } catch (error) {
      // No code is shown, so there is no code screen to wait for
      if (this.#pairing === pairing) void this.#cancelPairing()
      throw error
    }
  }

  /**
   * Connects the pairing's client. Once paired, the pairing is complete; otherwise the Lattice1
   * now shows a code.
   */
  async #connectPairing(pairing: Pairing): Promise<LatticeConnectResult> {
    let isPaired: boolean
    try {
      isPaired = await this.#connectClient(
        pairing.client,
        pairing.session.deviceId,
        () => this.#pairing === pairing || this.#isCompleted(pairing)
      )
    } catch (error) {
      // Paired by another call in the meantime, e.g. a code sent while asking for a new one
      if (this.#isCompleted(pairing)) return 'paired'

      this.#updatePendingPairing(pairing, { codeShownAt: null })
      throw this.#toLatticeError(error, pairing.session.baseUrl)
    }
    if (this.#isCompleted(pairing)) return 'paired'
    // A late answer to a pairing that was cancelled or replaced in the meantime
    if (this.#pairing !== pairing) throw new ExternalSignerError(PAIRING_CANCELLED_MESSAGE)

    if (isPaired) {
      await this.#completePairing(pairing)
      return 'paired'
    }

    this.pendingPairing = { isReconnect: pairing.isReconnect, codeShownAt: Date.now() }
    this.emitUpdate()
    return 'needsCode'
  }

  /** Uses the paired client for signing and saves its session */
  async #completePairing(pairing: Pairing) {
    this.#pairing = null
    this.pendingPairing = null
    this._resetDefaults()
    this.#setSession(pairing.session)
    this.walletSDK = pairing.client
    this.deviceId = this._getCurrentWalletUID()
    this.emitUpdate()

    // Saved even when it reconnects the saved session, which may have been removed in the
    // meantime (e.g. "Use another Lattice1" in another window)
    await this.#saveSession(pairing.session)
    // A signature waiting for the Lattice1 goes on: it connects again when it waited for an
    // unavailable Lattice1
    this.#settleSigningWait()
  }

  /** Waits for the user in the signing window, which shows `signingStatus` */
  #waitInSigningWindow(
    signingStatus: 'needsPairing' | 'unavailable',
    signature: LatticeSignature
  ): Promise<void> {
    // Cancelled after its connect ended, when nothing would stop this wait anymore
    if (signature.isCancelled) {
      return Promise.reject(new ExternalSignerError(SIGNING_CANCELLED_MESSAGE))
    }
    if (this.#signingWait) {
      return Promise.reject(new ExternalSignerError(ANOTHER_SIGNATURE_WAITING_MESSAGE))
    }

    return new Promise((resolve, reject) => {
      this.#signingWait = { signature, resolve, reject }
      // Sent to the UI with the status change below
      if (signingStatus === 'unavailable') this.signingUnavailableCount += 1
      this.#setSigningStatus(signingStatus)
    })
  }

  /** Lets the waiting signature go on, or fails it with `error` */
  #settleSigningWait(error?: ExternalSignerError) {
    const wait = this.#signingWait
    if (!wait) return

    this.#signingWait = null
    this.#setSigningStatus(null)
    if (error) wait.reject(error)
    else wait.resolve()
  }

  #stopSigningWait() {
    if (!this.#signingWait) return

    // Only the signature's own pairing. While the Lattice1 is unavailable, a pairing in progress
    // belongs to the connect screen, e.g. in another window
    if (this.signingStatus === 'needsPairing') void this.#cancelPairing()
    this.#settleSigningWait(new ExternalSignerError(PAIRING_CANCELLED_MESSAGE))
  }

  /** Whether the pairing completed, its client now used for signing */
  #isCompleted(pairing: Pairing) {
    return this.walletSDK === pairing.client
  }

  #updatePendingPairing(pairing: Pairing, update: Partial<LatticePendingPairing>) {
    if (this.#pairing !== pairing || !this.pendingPairing) return

    this.pendingPairing = { ...this.pendingPairing, ...update }
    this.emitUpdate()
  }

  /** Drops the pairing in progress. Resolves once the Lattice1 answered the request to close the code screen */
  async #cancelPairing(): Promise<void> {
    const pairing = this.#pairing
    if (!pairing) return

    const isCodeShown = !!this.pendingPairing?.codeShownAt
    this.#pairing = null
    this.pendingPairing = null
    this.emitUpdate()
    if (isCodeShown) await this.#closeCodeScreen(pairing.client)
  }

  /**
   * Asks the Lattice1 to close the code screen shown for `client`. It answers with a "pairing
   * failed" error even when it does, and doesn't always close it (then the code expires on its
   * own). Resolves once it answered.
   */
  async #closeCodeScreen(client: GridPlusSDKClient): Promise<void> {
    if (client.isPaired) return

    await callLattice(() => client.pair('')).catch((error) => {
      if (getLatticeResponseCode(error) === LATTICE_RESPONSE_CODE.pairFailed) return
      this.#logLatticeError('could not close the pairing code screen', error)
    })
  }

  /**
   * Asks the Lattice1 whether `client` is paired, which makes it show a code when it isn't.
   * When Ambire no longer waits for the answer - the request timed out, or `isStillWanted` is
   * false once it arrives - that code would make every connect fail as "locked" until it
   * expires, so its screen is closed.
   */
  async #connectClient(
    client: GridPlusSDKClient,
    deviceId: string,
    isStillWanted: () => boolean
  ): Promise<boolean> {
    // E.g. the connect screen in another window. See `isRequestShown`
    if (this.isRequestShown) throw new ExternalSignerError(REQUEST_SHOWN_MESSAGE)

    const request = client.connect(deviceId)
    this.#latestConnects.set(client, request)

    let isPaired: boolean
    try {
      isPaired = await callLattice(() => request)
    } catch (error) {
      if (error instanceof LatticeTimeoutError) this.#closeCodeOnLateAnswer(client, request)
      throw error
    }
    if (!isPaired && !isStillWanted()) this.#closeUnwantedCodeScreen(client, request)

    return isPaired
  }

  /** Once a connect that timed out gets its answer, closes the code it made the Lattice1 show */
  #closeCodeOnLateAnswer(client: GridPlusSDKClient, request: Promise<boolean>) {
    request
      .then((isPaired) => {
        if (!isPaired) this.#closeUnwantedCodeScreen(client, request)
      })
      .catch((error) => {
        // The user was already told it timed out, so this is only logged
        console.warn('LatticeController: a connect that timed out failed later', error)
      })
  }

  /**
   * Closes the code screen opened for a connect Ambire no longer waits for. Left alone when a
   * newer connect was sent with the same client, which the code may now be for, or a pairing
   * waits for a code shown on the Lattice1.
   */
  #closeUnwantedCodeScreen(client: GridPlusSDKClient, request: Promise<boolean>) {
    if (this.#latestConnects.get(client) !== request) return
    if (this.pendingPairing?.codeShownAt) return

    void this.#closeCodeScreen(client)
  }

  /**
   * Replies to the UI request behind a call with the task's result, or with its error in
   * plain language. Without a request, the error is shown as a toast.
   */
  async #respond(requestId: string | undefined, task: () => Promise<LatticeConnectResult | void>) {
    try {
      const res = await task()
      this.#replyToRequest(requestId, { ok: true, ...(res && { res }) })
    } catch (error) {
      const latticeError = this.#toLatticeError(error)
      if (requestId) {
        this.#replyToRequest(requestId, { ok: false, error: latticeError.message })
        return
      }

      // Already reported by `#toLatticeError` when unexpected
      this.emitError({ level: 'major', message: latticeError.message, error: latticeError })
    }
  }

  #replyToRequest(requestId: string | undefined, reply: UiReply) {
    if (!requestId) return

    this.#sendUiMessage({ requestId, ...reply })
  }

  async signAuthorization({
    signature,
    contract,
    chainId,
    nonce,
    signerPath
  }: {
    /** The signature it is sent for, see `signOnDevice` */
    signature: LatticeSignature
    contract: Hex
    chainId: bigint
    nonce: bigint
    signerPath: number[]
  }): Promise<any> {
    if (!this.walletSDK)
      throw new ExternalSignerError(NOT_CONNECTED_FOR_SIGNING_MESSAGE, {
        sendCrashReport: true
      })

    const authAddress = contract
    const authChainId = chainId
    const authNonce = nonce

    // Preparing the EIP-7702 authorization payload is copied from the gridplus-sdk signAuthorization method:
    // {@link https://github.com/GridPlus/gridplus-sdk/blob/8e0b1f53d975fbd3e1daa9cf65b50db54926ad50/src/api/signing.ts#L119-L142)
    // TODO: Use directly their `signAuthorization` when migrating away from the Client API to the GridPlus functional API
    const MAGIC = Buffer.from([0x05]) // EIP-7702 magic byte
    const message = Buffer.concat([
      MAGIC,
      Buffer.from(RLP.encode([authChainId, authAddress, authNonce]))
    ])
    const payload = {
      signerPath,
      curveType: GridPlusSDKConstants.SIGNING.CURVES.SECP256K1,
      hashType: GridPlusSDKConstants.SIGNING.HASHES.KECCAK256,
      encodingType: GridPlusSDKConstants.SIGNING.ENCODINGS.EIP7702_AUTH,
      payload: message
    }

    try {
      const response = await this.signOnDevice(signature, { data: payload })

      // Creating the signature components for the authorization is copied from the gridplus-sdk signAuthorization method:
      // https://github.com/GridPlus/gridplus-sdk/blob/8e0b1f53d975fbd3e1daa9cf65b50db54926ad50/src/api/signing.ts#L149-L171
      // TODO: Use directly their `signAuthorization` when migrating away from the Client API to the GridPlus functional API
      if (response.sig && (response as any).pubkey) {
        // Calculate the correct y-parity value using GridPlus SDK's utility
        const messageHash = Buffer.from(Hash.keccak256(message))
        const yParity = Utils.getYParity(messageHash, response.sig, (response as any).pubkey)

        // Handle both Buffer and string formats for r and s (copied from functional API)
        const rValue = Buffer.isBuffer(response.sig.r)
          ? `0x${response.sig.r.toString('hex')}`
          : response.sig.r
        const sValue = Buffer.isBuffer(response.sig.s)
          ? `0x${response.sig.s.toString('hex')}`
          : response.sig.s

        // Create a complete Authorization object with all required signature components
        const result = {
          address: authAddress,
          chainId: authChainId,
          nonce: authNonce,
          yParity: `0x${yParity.toString(16)}`, // Convert to hex string
          r: rValue,
          s: sValue,
          messageHash
        }

        return result
      }

      throw new Error(
        'Problem occurred when trying to create the signature components for the EIP-7702 authorization.'
      )
    } catch (error: any) {
      // Already explained, e.g. cancelled by the user, so not reported as a crash
      if (error instanceof ExternalSignerError) throw error
      if (isLatticeRequestFailure(error)) {
        throw new ExternalSignerError(
          withRelayHint(LATTICE_ERROR_MESSAGES.noAnswer, this.customRelayUrl)
        )
      }
      throw new ExternalSignerError(
        error?.message || 'Signing the EIP-7702 authorization failed.',
        {
          sendCrashReport: true
        }
      )
    }
  }

  _resetDefaults() {
    this.#unsavedSession = null
    this.#setSession(null)
    this.deviceId = ''
    this.walletSDK = null
  }

  // [re]connect to the Lattice. This should be done frequently to ensure
  // the expected wallet UID is still the one active in the Lattice.
  // This will handle SafeCard insertion/removal events.
  // Returns whether the Lattice is paired with this session.
  // When it isn't, it now shows a code. Once `isStillWanted` is false when it answers, nothing
  // waits for that code, so its screen is closed (see `#connectClient`).
  async _connect(isStillWanted: () => boolean = () => true): Promise<boolean> {
    // Both are set together (see `#restoreSession` and `#completePairing`)
    const { walletSDK } = this
    const deviceId = this.#session?.deviceId
    const relayUrl = this.#session?.baseUrl
    if (!walletSDK || !deviceId)
      throw new ExternalSignerError(
        'Could not connect to the Lattice1 device. Please try again or contact Ambire support.',
        {
          sendCrashReport: true
        }
      )

    let isPaired: boolean
    try {
      // Attempt to connect with a Lattice using a shorter timeout. If
      // the device is offline it will time out and we don't need to wait
      // for the SDK's 60s timeout.
      isPaired = await this.#connectClient(
        walletSDK,
        deviceId,
        () => this.walletSDK === walletSDK && isStillWanted()
      )
    } catch (error) {
      // Signing waits for the user to try again (see `#reconnectForSigning`)
      if (isLatticeUnavailable(error)) {
        throw new LatticeUnavailableError(getLatticeErrorMessage(error, relayUrl).message)
      }
      throw this.#toLatticeError(error)
    }
    // Replaced while connecting (paired again on the connect screen or forgotten). Not
    // `false`, which would treat the session that replaced it as no longer paired.
    if (this.walletSDK !== walletSDK) throw new ExternalSignerError(CONNECTION_CHANGED_MESSAGE)

    this.deviceId = this._getCurrentWalletUID()
    return isPaired
  }

  _getCurrentWalletUID() {
    if (!this.walletSDK) {
      return ''
    }
    const activeWallet = this.walletSDK.getActiveWallet()
    if (!activeWallet || !activeWallet.uid) {
      return ''
    }
    return activeWallet.uid.toString('hex')
  }

  async _keyIdxInCurrentWallet(key: ExternalKey) {
    // Get the last updated SDK wallet UID
    let activeWallet = this.walletSDK!.getActiveWallet()
    if (!activeWallet) {
      await this._connect()
      activeWallet = this.walletSDK!.getActiveWallet()
    }
    if (!activeWallet) {
      throw new ExternalSignerError(
        'Could not read the wallet on your Lattice1. Unlock it, check that its wallet or SafeCard is set up, and try again.'
      )
    }

    const activeUID = activeWallet.uid.toString('hex')
    // If this is already the active wallet we don't need to make a request
    if (key.meta.deviceId === activeUID) {
      return key.meta!.index
    }
    return null
  }
}

export default LatticeController
