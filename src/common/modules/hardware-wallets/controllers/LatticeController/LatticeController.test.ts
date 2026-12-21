import crypto from 'crypto'

import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'

import ExternalSignerError from '@ambire-common/classes/ExternalSignerError'
import LatticeKeyIterator from '@common/modules/hardware-wallets/libs/latticeKeyIterator'

import LatticeController, { LatticeSignature } from './LatticeController'
import {
  LATTICE_ERROR_MESSAGES,
  LATTICE_REQUEST_TIMEOUT_MS,
  PAIRING_CODE_LIFETIME_MS,
  LATTICE_RESPONSE_CODE,
  normalizePairingCode,
  normalizeRelayUrl,
  RELAY_HINT,
  withRelayHint
} from './latticePairing'
import { LatticeSessionStore, parseLatticeSession, serializeLatticeSession } from './latticeSession'

type FakeClientOptions = {
  name: string
  baseUrl: string
  timeout: number
  privKey: Buffer
  skipRetryOnWrongWallet: boolean
}

const WALLET_UID = Buffer.from('aa'.repeat(32), 'hex')

/** The code the Lattice1 shows in the tests */
const PAIRING_CODE = 'AB12CD34'

/** An error the Lattice1 answers with, as gridplus-sdk throws it */
const latticeError = (responseCode: number) =>
  Object.assign(new Error(`Lattice error ${responseCode}`), { responseCode })

/** What `connect` does for the next SDK client, set per test */
let connectToDevice: (client: FakeClient) => Promise<boolean>
/** What `pair` does, set per test. The Lattice1 answers a wrong code with error 133 */
let pairWithCode: (client: FakeClient, code: string) => Promise<boolean>
/** What `sign` does, set per test: the Lattice1 shows the request until the user answers */
let signOnLattice: () => Promise<unknown>
const createdClients: FakeClient[] = []

class FakeClient {
  options: FakeClientOptions

  baseUrl: string

  timeout: number

  isPaired = false

  connect = jest.fn<(deviceId: string) => Promise<boolean>>(async () => {
    this.isPaired = await connectToDevice(this)
    return this.isPaired
  })

  pair = jest.fn<(code: string) => Promise<boolean>>(async (code) => {
    const hasActiveWallet = await pairWithCode(this, code)
    this.isPaired = true
    return hasActiveWallet
  })

  getActiveWallet = jest.fn(() => (this.isPaired ? { uid: WALLET_UID } : undefined))

  sign = jest.fn<(request: unknown) => Promise<unknown>>(async () => signOnLattice())

  constructor(options: FakeClientOptions) {
    this.options = options
    this.baseUrl = options.baseUrl
    this.timeout = options.timeout
    createdClients.push(this)
  }
}

jest.mock('gridplus-sdk', () => ({
  Client: jest.fn((options: FakeClientOptions) => new FakeClient(options)),
  // Only what building a signing request reads
  Constants: { SIGNING: { CURVES: {}, HASHES: {}, ENCODINGS: {} } },
  Utils: {}
}))
// The browser extension's app name, which the existing pairings use (see `LATTICE_APP_NAME`)
jest.mock('@common/config/env', () => ({ isMobile: false }))

/** Reports the unexpected errors, like the crash reporting of the app does */
const captureException = jest.fn()

const DEVICE_ID = 'Ab12Cd'
const PASSWORD = 'connector-password'
const APP_NAME = 'Ambire Wallet (browser)'
const BASE_URL = 'https://signing.gridpl.us'
/** The address of a relay the user runs, as Ambire saves it */
const CUSTOM_RELAY_URL = 'http://192.168.1.10:3000'
const PATH = "m/44'/60'/0'/0/<account>"

/** The key the Lattice Connector pairs, see `deriveLatticeSessionKey` */
const SESSION_KEY = crypto
  .createHash('sha256')
  .update(Buffer.concat([Buffer.from(PASSWORD), Buffer.from(DEVICE_ID), Buffer.from(APP_NAME)]))
  .digest()
  .toString('hex')

const SAVED_SESSION = serializeLatticeSession({
  deviceId: DEVICE_ID,
  privKey: SESSION_KEY,
  baseUrl: BASE_URL,
  appName: APP_NAME
})

const makeStore = (savedSession: string | null = null) => {
  let saved = savedSession
  const store = {
    isReady: jest.fn(() => true),
    get: jest.fn(async () => saved),
    set: jest.fn(async (session: string) => {
      saved = session
    }),
    clear: jest.fn(async () => {
      saved = null
    })
  }
  return store satisfies LatticeSessionStore
}

type Reply = { requestId: string; ok: boolean; res?: string; error?: string }

const makeController = (
  store: LatticeSessionStore,
  Controller: typeof LatticeController = LatticeController
) => {
  const replies: Reply[] = []
  const controller = new Controller(undefined, {
    sessionStore: store,
    sendUiMessage: (reply) => replies.push(reply),
    captureException
  })
  let requestCount = 0
  /** Calls a method like `dispatchAndWait` does, with a request ID last, and gives its reply */
  const call = async <M extends PairingMethod>(
    method: M,
    ...args: DropRequestId<Parameters<LatticeController[M]>>
  ): Promise<Reply> => {
    requestCount += 1
    const requestId = `request-${requestCount}`
    await (controller[method] as (...a: unknown[]) => Promise<void> | void)(...args, requestId)
    const reply = replies.find((r) => r.requestId === requestId)
    if (!reply) throw new Error(`${method} did not reply`)
    return reply
  }
  return { controller, call, replies }
}

/** Connects the Lattice1 for a new signature, as `LatticeSigner` does before it signs */
const unlock = (controller: LatticeController, signature = new LatticeSignature()) =>
  controller.unlockForSignature(signature)

type PairingMethod =
  | 'connectSavedLattice'
  | 'connectWithCredentials'
  | 'submitPairingCode'
  | 'requestNewPairingCode'
  | 'cancelPairing'
  | 'retrySigningConnection'
  | 'forgetLattice'

type DropRequestId<T extends unknown[]> = T extends [...infer Args, (string | undefined)?]
  ? Args
  : never

const PAIRING_CANCELLED_MESSAGE = 'Connecting your Lattice1 was cancelled.'

beforeEach(() => {
  createdClients.length = 0
  connectToDevice = async () => true
  pairWithCode = async (_client, code) => {
    if (code !== PAIRING_CODE) throw latticeError(LATTICE_RESPONSE_CODE.pairFailed)
    return true
  }
  signOnLattice = async () => ({ sig: {} })
  jest.mocked(captureException).mockClear()
})

describe('LatticeController saved session', () => {
  test('connects with the saved session after a restart, without asking the user', async () => {
    const store = makeStore(SAVED_SESSION)
    const { controller } = makeController(store)

    await expect(unlock(controller)).resolves.toBe('JUST_UNLOCKED')

    expect(controller.signingStatus).toBeNull()
    expect(createdClients).toHaveLength(1)
    expect(createdClients[0]!.options).toEqual(
      expect.objectContaining({ name: APP_NAME, baseUrl: BASE_URL, skipRetryOnWrongWallet: true })
    )
    expect(createdClients[0]!.options.privKey.toString('hex')).toBe(SESSION_KEY)
    expect(createdClients[0]!.connect).toHaveBeenCalledWith(DEVICE_ID)
    expect(controller.isUnlocked()).toBe(true)
    // Nothing changed, so nothing is saved again
    expect(store.set).not.toHaveBeenCalled()
  })

  test('reconnects on every unlock, without reading the saved session again', async () => {
    const store = makeStore(SAVED_SESSION)
    const { controller } = makeController(store)

    await unlock(controller)
    await expect(unlock(controller)).resolves.toBe('ALREADY_UNLOCKED')

    expect(store.get).toHaveBeenCalledTimes(1)
    expect(createdClients).toHaveLength(1)
    expect(createdClients[0]!.connect).toHaveBeenCalledTimes(2)
  })

  test('keeps the saved session when the Lattice is locked or unreachable', async () => {
    const store = makeStore(SAVED_SESSION)
    const { controller, call } = makeController(store)
    connectToDevice = async () => {
      throw latticeError(LATTICE_RESPONSE_CODE.deviceLocked)
    }

    const unlockPromise = unlock(controller)
    await flushRequests()

    expect(store.clear).not.toHaveBeenCalled()
    expect(controller.signingStatus).toBe('unavailable')

    // Once unlocked, the same session connects
    connectToDevice = async () => true
    await call('retrySigningConnection')
    await expect(unlockPromise).resolves.toBe('JUST_UNLOCKED')
    expect(createdClients).toHaveLength(1)
  })

  test('removes a saved session it cannot read, then asks the user to connect the Lattice1', async () => {
    const store = makeStore('{"deviceId":"Ab12Cd"}')
    const { controller } = makeController(store)

    const unlockPromise = unlock(controller)
    await flushRequests()

    expect(store.clear).toHaveBeenCalledTimes(1)
    expect(captureException).toHaveBeenCalledTimes(1)
    expect(controller.signingStatus).toBe('needsPairing')

    await controller.signingCleanup()
    await expect(unlockPromise).rejects.toThrow(PAIRING_CANCELLED_MESSAGE)
  })

  test('shows a plain error and reports it when the saved session cannot be loaded', async () => {
    const store = makeStore()
    store.get.mockRejectedValueOnce(new Error('keystore: not unlocked'))
    const { controller } = makeController(store)

    await expect(unlock(controller)).rejects.toThrow(
      'Could not load your saved Lattice1 connection. Please try again or contact Ambire support.'
    )

    expect(captureException).toHaveBeenCalledWith(new Error('keystore: not unlocked'))
    expect(controller.signingStatus).toBeNull()
  })

  test('stays connected when saving the session fails, and reports it', async () => {
    const store = makeStore()
    store.set.mockRejectedValueOnce(new Error('storage is full'))
    const { controller, call } = makeController(store)

    const reply = await call('connectWithCredentials', DEVICE_ID, PASSWORD, '')

    expect(reply.res).toBe('paired')
    expect(controller.isUnlocked()).toBe(true)
    expect(captureException).toHaveBeenCalledWith(new Error('storage is full'))
  })
})

describe('LatticeController signing without a connected Lattice1', () => {
  test('waits for the user to connect the Lattice1 in the signing window, then goes on', async () => {
    const store = makeStore()
    const { controller, call } = makeController(store)

    const unlockPromise = unlock(controller)
    await flushRequests()
    expect(controller.signingStatus).toBe('needsPairing')

    const reply = await call('connectWithCredentials', DEVICE_ID, PASSWORD, '')

    expect(reply.res).toBe('paired')
    await expect(unlockPromise).resolves.toBe('JUST_UNLOCKED')
    // Connected once more before signing, as the Lattice Connector did
    expect(createdClients[0]!.connect).toHaveBeenCalledTimes(2)
    expect(controller.signingStatus).toBeNull()
    expect(controller.isUnlocked()).toBe(true)
    const savedSession = store.set.mock.calls[0]![0]
    expect(parseLatticeSession(savedSession)?.privKey).toBe(SESSION_KEY)
    expect(savedSession).not.toContain(PASSWORD)
  })

  test('asks only for the code when the Lattice1 no longer knows Ambire, and keeps the session', async () => {
    const store = makeStore(SAVED_SESSION)
    const { controller, call } = makeController(store)
    connectToDevice = async () => false

    const unlockPromise = unlock(controller)
    await flushRequests()
    expect(controller.signingStatus).toBe('needsPairing')
    expect(store.clear).not.toHaveBeenCalled()
    // Connecting made the Lattice1 show a code, which is waited for
    expect(controller.pendingPairing).toEqual({
      isReconnect: true,
      codeShownAt: expect.any(Number)
    })
    expect(controller.isUnlocked()).toBe(false)

    // What the signing window does
    const reconnectReply = await call('connectSavedLattice')
    expect(reconnectReply.res).toBe('needsCode')
    // Not connected again while the code is shown, which the Lattice1 refuses as "locked"
    expect(createdClients).toHaveLength(1)
    expect(createdClients[0]!.connect).toHaveBeenCalledTimes(1)

    // Once paired, the Lattice1 knows the session
    connectToDevice = async () => true
    const codeReply = await call('submitPairingCode', PAIRING_CODE)

    expect(codeReply.res).toBe('paired')
    expect(createdClients[0]!.pair).toHaveBeenCalledWith(PAIRING_CODE)
    await expect(unlockPromise).resolves.toBe('JUST_UNLOCKED')
    // A transaction sent right after pairing froze the Lattice1, so it is connected once more
    const { connect, pair } = createdClients[0]!
    expect(connect).toHaveBeenCalledTimes(2)
    expect(connect.mock.invocationCallOrder[1]).toBeGreaterThan(pair.mock.invocationCallOrder[0]!)
    expect(controller.walletSDK).toBe(createdClients[0])
    expect(store.set).toHaveBeenCalledWith(SAVED_SESSION)
  })

  test('connects again for a new code once the code shown has expired', async () => {
    const { controller, call } = makeController(makeStore(SAVED_SESSION))
    connectToDevice = async () => false
    const unlockPromise = unlock(controller)
    await flushRequests()
    const codeShownAt = controller.pendingPairing!.codeShownAt!
    const now = jest.spyOn(Date, 'now').mockReturnValue(codeShownAt + PAIRING_CODE_LIFETIME_MS)

    const reply = await call('connectSavedLattice')

    now.mockRestore()
    expect(reply.res).toBe('needsCode')
    expect(createdClients).toHaveLength(2)
    await controller.signingCleanup()
    await expect(unlockPromise).rejects.toThrow(PAIRING_CANCELLED_MESSAGE)
  })

  test('fails the signature when the Lattice1 no longer knows the session right after pairing', async () => {
    const { controller, call } = makeController(makeStore())
    const unlockPromise = unlock(controller)
    await flushRequests()
    // Paired when connecting, no longer when connecting again before signing (e.g. Ambire
    // removed from its Permissions right away)
    let connectCount = 0
    connectToDevice = async () => {
      connectCount += 1
      return connectCount === 1
    }
    await call('connectWithCredentials', DEVICE_ID, PASSWORD, '')

    await expect(unlockPromise).rejects.toThrow(
      'Your Lattice1 is no longer connected to Ambire. Please try signing again.'
    )
    // The code it shows again is closed, as nothing waits for it
    expect(createdClients[0]!.pair).toHaveBeenCalledWith('')
  })

  test('cancelling the signing request fails the signature with a plain error', async () => {
    const { controller, call } = makeController(makeStore())
    connectToDevice = async () => false
    const unlockPromise = unlock(controller)
    await flushRequests()
    await call('connectWithCredentials', DEVICE_ID, PASSWORD, '')

    // "Cancel request" in the signing window ends signing, which cleans up
    await controller.signingCleanup()

    await expect(unlockPromise).rejects.toThrow(PAIRING_CANCELLED_MESSAGE)
    expect(controller.signingStatus).toBeNull()
    // The Lattice1 is asked to close its code screen
    expect(controller.pendingPairing).toBeNull()
    expect(createdClients[0]!.pair).toHaveBeenCalledWith('')
  })

  test('signing cleanup stops a waiting signature', async () => {
    const { controller } = makeController(makeStore())
    const unlockPromise = unlock(controller)
    await flushRequests()

    await controller.signingCleanup()

    await expect(unlockPromise).rejects.toThrow(PAIRING_CANCELLED_MESSAGE)
    expect(controller.signingStatus).toBeNull()
  })

  test('signing cleanup leaves a pairing alone when no signature waits', async () => {
    const { controller, call } = makeController(makeStore())
    connectToDevice = async () => false
    await call('connectWithCredentials', DEVICE_ID, PASSWORD, '')

    // Signing calls it when it starts too
    await controller.signingCleanup()

    expect(controller.pendingPairing).not.toBeNull()
    expect(createdClients[0]!.pair).not.toHaveBeenCalled()
  })

  test('a second signature is refused without disturbing the code the first one waits for', async () => {
    const { controller } = makeController(makeStore(SAVED_SESSION))
    connectToDevice = async () => false
    const firstUnlock = unlock(controller)
    await flushRequests()
    const { pendingPairing } = controller

    await expect(unlock(controller)).rejects.toThrow(
      'Another signature is waiting for your Lattice1 to connect. Finish or cancel it first.'
    )

    // Nothing was sent to the Lattice1, which still shows the code the first one waits for
    expect(createdClients).toHaveLength(1)
    expect(createdClients[0]!.connect).toHaveBeenCalledTimes(1)
    expect(controller.pendingPairing).toBe(pendingPairing)
    expect(controller.signingStatus).toBe('needsPairing')
    await controller.signingCleanup()
    await expect(firstUnlock).rejects.toThrow(PAIRING_CANCELLED_MESSAGE)
  })
})

describe('LatticeController signing with an unavailable Lattice1', () => {
  test('shows that it connects before signing, until the Lattice1 answers', async () => {
    const { controller } = makeController(makeStore(SAVED_SESSION))
    const answer = makeDeferred<boolean>()
    connectToDevice = () => answer.promise

    const unlockPromise = unlock(controller)
    await flushRequests()
    expect(controller.signingStatus).toBe('connecting')

    answer.resolve(true)

    await expect(unlockPromise).resolves.toBe('JUST_UNLOCKED')
    expect(controller.signingStatus).toBeNull()
  })

  test('counts each time it finds the Lattice1 unavailable, also after a retry that fails at once', async () => {
    const { controller, call } = makeController(makeStore(SAVED_SESSION))
    connectToDevice = async () => {
      throw new Error('Failed to make request to device:\nFailed to fetch')
    }
    expect(controller.signingUnavailableCount).toBe(0)

    const unlockPromise = unlock(controller)
    await flushRequests()
    expect(controller.signingStatus).toBe('unavailable')
    expect(controller.signingUnavailableCount).toBe(1)

    // The signing window tells that trying again failed by the count, not by the status
    await call('retrySigningConnection')
    await flushRequests()
    expect(controller.signingStatus).toBe('unavailable')
    expect(controller.signingUnavailableCount).toBe(2)

    connectToDevice = async () => true
    await call('retrySigningConnection')
    await expect(unlockPromise).resolves.toBe('JUST_UNLOCKED')
    expect(controller.signingUnavailableCount).toBe(2)
    expect(JSON.parse(JSON.stringify(controller)).signingUnavailableCount).toBe(2)
  })

  test.each([
    ['locked or showing another screen', () => latticeError(LATTICE_RESPONSE_CODE.deviceLocked)],
    ['busy', () => latticeError(LATTICE_RESPONSE_CODE.deviceBusy)],
    ['not answering', () => new Error('Failed to make request to device:\nsignal is aborted')]
  ])('waits for the user to try again when it is %s, then signs', async (_case, makeError) => {
    const store = makeStore(SAVED_SESSION)
    const { controller, call } = makeController(store)
    connectToDevice = async () => {
      throw makeError()
    }

    const unlockPromise = unlock(controller)
    await flushRequests()
    expect(controller.signingStatus).toBe('unavailable')

    // Still unavailable, so it waits again
    const firstRetry = await call('retrySigningConnection')
    expect(firstRetry.ok).toBe(true)
    await flushRequests()
    expect(controller.signingStatus).toBe('unavailable')
    expect(createdClients[0]!.connect).toHaveBeenCalledTimes(2)

    connectToDevice = async () => true
    await call('retrySigningConnection')

    await expect(unlockPromise).resolves.toBe('JUST_UNLOCKED')
    expect(controller.signingStatus).toBeNull()
    expect(createdClients).toHaveLength(1)
    expect(store.clear).not.toHaveBeenCalled()
    expect(captureException).not.toHaveBeenCalled()
  })

  test('fails the signature right away for an error the user cannot fix on the Lattice1', async () => {
    const { controller } = makeController(makeStore(SAVED_SESSION))
    connectToDevice = async () => {
      throw new Error('socket hang up')
    }

    await expect(unlock(controller)).rejects.toThrow(LATTICE_ERROR_MESSAGES.unknown)

    expect(controller.signingStatus).toBeNull()
    expect(captureException).toHaveBeenCalledTimes(1)
  })

  test('cancelling fails the signature and leaves a pairing on the connect screen alone', async () => {
    const { controller, call } = makeController(makeStore(SAVED_SESSION))
    connectToDevice = async (client) => {
      if (client === createdClients[0]) throw latticeError(LATTICE_RESPONSE_CODE.deviceLocked)
      return false
    }
    const unlockPromise = unlock(controller)
    await flushRequests()
    // The connect screen, e.g. in another window, waits for a code meanwhile
    await call('connectWithCredentials', 'Zz99Yy', 'another-password', '')
    const { pendingPairing } = controller

    // "Cancel request" in the signing window ends signing, which cleans up
    await controller.signingCleanup()

    await expect(unlockPromise).rejects.toThrow(PAIRING_CANCELLED_MESSAGE)
    expect(controller.signingStatus).toBeNull()
    expect(controller.pendingPairing).toBe(pendingPairing)
    expect(createdClients[1]!.pair).not.toHaveBeenCalled()
  })

  test('signing cleanup stops a signature waiting for the Lattice1', async () => {
    const { controller } = makeController(makeStore(SAVED_SESSION))
    connectToDevice = async () => {
      throw latticeError(LATTICE_RESPONSE_CODE.deviceLocked)
    }
    const unlockPromise = unlock(controller)
    await flushRequests()

    await controller.signingCleanup()

    await expect(unlockPromise).rejects.toThrow(PAIRING_CANCELLED_MESSAGE)
    expect(controller.signingStatus).toBeNull()
  })

  test('trying again connects only once, even when pressed twice', async () => {
    const { controller, call } = makeController(makeStore(SAVED_SESSION))
    connectToDevice = async () => {
      throw latticeError(LATTICE_RESPONSE_CODE.deviceLocked)
    }
    const unlockPromise = unlock(controller)
    await flushRequests()
    const answer = makeDeferred<boolean>()
    connectToDevice = () => answer.promise

    await call('retrySigningConnection')
    const secondReply = await call('retrySigningConnection')
    await flushRequests()

    expect(secondReply.ok).toBe(true)
    expect(controller.signingStatus).toBe('connecting')
    answer.resolve(true)
    await expect(unlockPromise).resolves.toBe('JUST_UNLOCKED')
    expect(createdClients[0]!.connect).toHaveBeenCalledTimes(2)
  })

  test('trying again does nothing while the signature waits for the user to connect the Lattice1', async () => {
    const { controller, call } = makeController(makeStore())
    const unlockPromise = unlock(controller)
    await flushRequests()

    const reply = await call('retrySigningConnection')
    await flushRequests()

    expect(reply.ok).toBe(true)
    expect(controller.signingStatus).toBe('needsPairing')
    await controller.signingCleanup()
    await expect(unlockPromise).rejects.toThrow(PAIRING_CANCELLED_MESSAGE)
  })

  test('a signature that connects meanwhile leaves the other one waiting for the Lattice1 on screen', async () => {
    const { controller } = makeController(makeStore(SAVED_SESSION))
    const firstAnswer = makeDeferred<boolean>()
    const secondAnswer = makeDeferred<boolean>()
    const answers = [firstAnswer.promise, secondAnswer.promise]
    connectToDevice = () => answers.shift()!
    const firstUnlock = unlock(controller)
    await flushRequests()
    const secondUnlock = unlock(controller)
    await flushRequests()

    firstAnswer.reject(latticeError(LATTICE_RESPONSE_CODE.deviceLocked))
    await flushRequests()
    secondAnswer.resolve(true)

    await expect(secondUnlock).resolves.toBe('JUST_UNLOCKED')
    expect(controller.signingStatus).toBe('unavailable')
    await controller.signingCleanup()
    await expect(firstUnlock).rejects.toThrow(PAIRING_CANCELLED_MESSAGE)
  })

  test('a second signature is refused while the first one waits for the Lattice1', async () => {
    const { controller } = makeController(makeStore(SAVED_SESSION))
    connectToDevice = async () => {
      throw latticeError(LATTICE_RESPONSE_CODE.deviceLocked)
    }
    const firstUnlock = unlock(controller)
    await flushRequests()

    await expect(unlock(controller)).rejects.toThrow(
      'Another signature is waiting for your Lattice1 to connect. Finish or cancel it first.'
    )

    expect(createdClients[0]!.connect).toHaveBeenCalledTimes(1)
    expect(controller.signingStatus).toBe('unavailable')
    await controller.signingCleanup()
    await expect(firstUnlock).rejects.toThrow(PAIRING_CANCELLED_MESSAGE)
  })

  test('waits when connecting again right after pairing finds the Lattice1 unavailable', async () => {
    const { controller, call } = makeController(makeStore())
    const unlockPromise = unlock(controller)
    await flushRequests()
    let connectCount = 0
    connectToDevice = async () => {
      connectCount += 1
      if (connectCount === 2) throw latticeError(LATTICE_RESPONSE_CODE.deviceBusy)
      return true
    }
    await call('connectWithCredentials', DEVICE_ID, PASSWORD, '')
    await flushRequests()
    expect(controller.signingStatus).toBe('unavailable')

    await call('retrySigningConnection')

    await expect(unlockPromise).resolves.toBe('JUST_UNLOCKED')
    expect(createdClients[0]!.connect).toHaveBeenCalledTimes(3)
  })

  test('listing accounts never waits for the user when the Lattice1 is unavailable', async () => {
    const { controller } = makeController(makeStore(SAVED_SESSION))
    connectToDevice = async () => {
      throw latticeError(LATTICE_RESPONSE_CODE.deviceLocked)
    }

    await expect(controller.connectForAccountList()).rejects.toThrow(LATTICE_ERROR_MESSAGES.locked)
    expect(controller.signingStatus).toBeNull()
  })

  describe('with a Lattice1 that does not answer', () => {
    beforeEach(() => {
      jest.useFakeTimers()
    })

    afterEach(() => {
      jest.useRealTimers()
    })

    test("waits for the user to try again after Ambire's timeout", async () => {
      const { controller, call } = makeController(makeStore(SAVED_SESSION))
      connectToDevice = () => new Promise<boolean>(() => {})

      const unlockPromise = unlock(controller)
      await jest.advanceTimersByTimeAsync(0)
      expect(controller.signingStatus).toBe('connecting')
      await jest.advanceTimersByTimeAsync(LATTICE_REQUEST_TIMEOUT_MS)
      expect(controller.signingStatus).toBe('unavailable')

      connectToDevice = async () => true
      await call('retrySigningConnection')

      await expect(unlockPromise).resolves.toBe('JUST_UNLOCKED')
    })
  })
})

/** A promise the test settles when it wants, to stand for a Lattice1 that hasn't answered yet */
const makeDeferred = <T>() => {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

describe('LatticeController pairing with a device ID and password', () => {
  test('connects a Lattice1 paired before without a code, and saves the session', async () => {
    const store = makeStore()
    const { controller, call } = makeController(store)

    const reply = await call('connectWithCredentials', DEVICE_ID, PASSWORD, '')

    expect(reply).toEqual({ requestId: reply.requestId, ok: true, res: 'paired' })
    expect(createdClients).toHaveLength(1)
    expect(createdClients[0]!.options.privKey.toString('hex')).toBe(SESSION_KEY)
    expect(createdClients[0]!.connect).toHaveBeenCalledWith(DEVICE_ID)
    expect(createdClients[0]!.pair).not.toHaveBeenCalled()
    expect(controller.isUnlocked()).toBe(true)
    expect(controller.pendingPairing).toBeNull()
    expect(parseLatticeSession(store.set.mock.calls[0]![0])).toEqual({
      deviceId: DEVICE_ID,
      privKey: SESSION_KEY,
      baseUrl: BASE_URL,
      appName: APP_NAME
    })
  })

  test('pairs a new Lattice1 with the code it shows', async () => {
    const store = makeStore()
    const { controller, call } = makeController(store)
    connectToDevice = async () => false

    const connectReply = await call('connectWithCredentials', DEVICE_ID, PASSWORD, '')

    expect(connectReply.res).toBe('needsCode')
    expect(controller.pendingPairing).toEqual({
      isReconnect: false,
      codeShownAt: expect.any(Number)
    })
    expect(controller.isUnlocked()).toBe(false)
    expect(store.set).not.toHaveBeenCalled()

    // Typed in lowercase and with spaces around it
    const codeReply = await call('submitPairingCode', ` ${PAIRING_CODE.toLowerCase()} `)

    expect(codeReply).toEqual({ requestId: codeReply.requestId, ok: true, res: 'paired' })
    expect(createdClients[0]!.pair).toHaveBeenCalledWith(PAIRING_CODE)
    expect(controller.pendingPairing).toBeNull()
    expect(controller.walletSDK).toBe(createdClients[0])
    expect(controller.isUnlocked()).toBe(true)
    expect(store.set).toHaveBeenCalledTimes(1)
  })

  test('uses the device ID as typed, only without spaces around it', async () => {
    const { call } = makeController(makeStore())

    await call('connectWithCredentials', `  ${DEVICE_ID} `, PASSWORD, '')

    expect(createdClients[0]!.connect).toHaveBeenCalledWith(DEVICE_ID)
    expect(createdClients[0]!.options.privKey.toString('hex')).toBe(SESSION_KEY)
  })

  test('connects through the relay the user set, also after a restart', async () => {
    const store = makeStore()
    const { call } = makeController(store)

    const reply = await call(
      'connectWithCredentials',
      DEVICE_ID,
      PASSWORD,
      ' http://192.168.1.10:3000/ '
    )

    expect(reply.res).toBe('paired')
    expect(createdClients[0]!.options.baseUrl).toBe(CUSTOM_RELAY_URL)
    const savedSession = store.set.mock.calls[0]![0]
    expect(parseLatticeSession(savedSession)?.baseUrl).toBe(CUSTOM_RELAY_URL)

    const { controller: restartedController } = makeController(store)
    await unlock(restartedController)
    expect(createdClients[1]!.options.baseUrl).toBe(CUSTOM_RELAY_URL)
  })

  test('connects through the GridPlus relay when no relay is set', async () => {
    const store = makeStore()
    const { call } = makeController(store)

    await call('connectWithCredentials', DEVICE_ID, PASSWORD, '  ')

    expect(createdClients[0]!.options.baseUrl).toBe(BASE_URL)
    expect(parseLatticeSession(store.set.mock.calls[0]![0])?.baseUrl).toBe(BASE_URL)
  })

  test('refuses a relay address it cannot use, without contacting the Lattice1', async () => {
    const { call } = makeController(makeStore())

    const reply = await call('connectWithCredentials', DEVICE_ID, PASSWORD, 'ftp://192.168.1.10')

    expect(reply).toEqual({
      requestId: reply.requestId,
      ok: false,
      error: LATTICE_ERROR_MESSAGES.invalidRelayUrl
    })
    expect(createdClients).toHaveLength(0)
  })

  test.each([
    ['an empty device ID', '  ', PASSWORD, 'Enter the device ID of your Lattice1.'],
    [
      'an empty password',
      DEVICE_ID,
      '',
      'Enter the password you use to connect your Lattice1 to Ambire.'
    ]
  ])('refuses %s without contacting the Lattice1', async (_case, deviceId, password, error) => {
    const { call } = makeController(makeStore())

    const reply = await call('connectWithCredentials', deviceId, password, '')

    expect(reply).toEqual({ requestId: reply.requestId, ok: false, error })
    expect(createdClients).toHaveLength(0)
  })

  test('refuses a code in the wrong format without sending it, and keeps waiting', async () => {
    const { controller, call } = makeController(makeStore())
    connectToDevice = async () => false
    await call('connectWithCredentials', DEVICE_ID, PASSWORD, '')

    const reply = await call('submitPairingCode', 'AB12')

    expect(reply.error).toBe('Enter the 8-character code shown on your Lattice1.')
    expect(createdClients[0]!.pair).not.toHaveBeenCalled()
    expect(controller.pendingPairing?.codeShownAt).toEqual(expect.any(Number))
  })

  test('after a wrong code, explains all its causes and pairs with a new code', async () => {
    const store = makeStore()
    const { controller, call } = makeController(store)
    connectToDevice = async () => false
    await call('connectWithCredentials', DEVICE_ID, PASSWORD, '')

    const wrongCodeReply = await call('submitPairingCode', 'ZZZZ9999')

    expect(wrongCodeReply.error).toBe(LATTICE_ERROR_MESSAGES.pairingFailed)
    // The Lattice1 closed the code screen
    expect(controller.pendingPairing).toEqual({ isReconnect: false, codeShownAt: null })
    expect(captureException).not.toHaveBeenCalled()

    const newCodeReply = await call('requestNewPairingCode')

    expect(newCodeReply.res).toBe('needsCode')
    expect(createdClients[0]!.connect).toHaveBeenCalledTimes(2)
    expect(controller.pendingPairing?.codeShownAt).toEqual(expect.any(Number))

    const codeReply = await call('submitPairingCode', PAIRING_CODE)

    expect(codeReply.res).toBe('paired')
    expect(store.set).toHaveBeenCalledTimes(1)
  })

  test('replaces the saved Lattice1 once another one is paired', async () => {
    const store = makeStore(SAVED_SESSION)
    const { call } = makeController(store)

    await call('connectWithCredentials', 'Zz99Yy', 'another-password', '')

    expect(parseLatticeSession(store.set.mock.calls[0]![0])?.deviceId).toBe('Zz99Yy')
  })
})

describe('LatticeController reconnecting the saved Lattice1', () => {
  test('tells when there is no saved Lattice1', async () => {
    const { call } = makeController(makeStore())

    const reply = await call('connectSavedLattice')

    expect(reply.res).toBe('noSavedSession')
    expect(createdClients).toHaveLength(0)
  })

  test('connects the saved Lattice1 and saves the same session', async () => {
    const store = makeStore(SAVED_SESSION)
    const { controller, call } = makeController(store)

    const reply = await call('connectSavedLattice')

    expect(reply.res).toBe('paired')
    expect(createdClients[0]!.options.privKey.toString('hex')).toBe(SESSION_KEY)
    expect(controller.isUnlocked()).toBe(true)
    expect(store.set).toHaveBeenCalledWith(SAVED_SESSION)
  })

  test('asks only for the code when the Lattice1 no longer knows Ambire, and keeps the session', async () => {
    const store = makeStore(SAVED_SESSION)
    const { controller, call } = makeController(store)
    connectToDevice = async () => false

    const reply = await call('connectSavedLattice')

    expect(reply.res).toBe('needsCode')
    expect(controller.pendingPairing).toEqual({
      isReconnect: true,
      codeShownAt: expect.any(Number)
    })
    expect(store.clear).not.toHaveBeenCalled()

    const wrongCodeReply = await call('submitPairingCode', 'ZZZZ9999')
    expect(wrongCodeReply.error).toBe(LATTICE_ERROR_MESSAGES.reconnectPairingFailed)

    await call('requestNewPairingCode')
    const codeReply = await call('submitPairingCode', PAIRING_CODE)

    expect(codeReply.res).toBe('paired')
    expect(controller.isUnlocked()).toBe(true)
    // Paired again with the saved session key
    expect(store.set).toHaveBeenCalledWith(SAVED_SESSION)
    expect(store.clear).not.toHaveBeenCalled()
  })

  test('saves the session again when it was removed while waiting for the code', async () => {
    const store = makeStore(SAVED_SESSION)
    const { call } = makeController(store)
    connectToDevice = async () => false
    await call('connectSavedLattice')

    // E.g. by "Use another Lattice1" in another window
    await store.clear()

    const codeReply = await call('submitPairingCode', PAIRING_CODE)

    expect(codeReply.res).toBe('paired')
    await expect(store.get()).resolves.toBe(SAVED_SESSION)
  })
})

describe('LatticeController pairing errors', () => {
  test.each([
    ['locked', LATTICE_RESPONSE_CODE.deviceLocked, LATTICE_ERROR_MESSAGES.locked],
    ['busy', LATTICE_RESPONSE_CODE.deviceBusy, LATTICE_ERROR_MESSAGES.busy],
    [
      'not accepting pairings',
      LATTICE_RESPONSE_CODE.pairDisabled,
      LATTICE_ERROR_MESSAGES.pairingDisabled
    ]
  ])(
    'explains a Lattice1 that is %s and drops the pairing',
    async (_case, responseCode, message) => {
      const { controller, call } = makeController(makeStore())
      connectToDevice = async () => {
        throw latticeError(responseCode)
      }

      const reply = await call('connectWithCredentials', DEVICE_ID, PASSWORD, '')

      expect(reply.error).toBe(message)
      expect(controller.pendingPairing).toBeNull()
      expect(captureException).not.toHaveBeenCalled()

      const codeReply = await call('submitPairingCode', PAIRING_CODE)
      expect(codeReply.error).toBe(
        'Your Lattice1 is no longer waiting for a code. Start connecting it again.'
      )
    }
  )

  test('explains a request the Lattice1 did not answer, as gridplus-sdk reports it', async () => {
    const { controller } = makeController(makeStore(SAVED_SESSION))
    connectToDevice = async () => {
      throw new Error('Failed to make request to device:\nsignal is aborted without reason')
    }

    await expect(controller.connectForAccountList()).rejects.toThrow(
      LATTICE_ERROR_MESSAGES.noAnswer
    )
    expect(captureException).not.toHaveBeenCalled()
  })

  test('reports an unknown error and shows a plain one', async () => {
    const { call } = makeController(makeStore())
    const unknownError = new Error('socket hang up')
    connectToDevice = async () => {
      throw unknownError
    }

    const reply = await call('connectWithCredentials', DEVICE_ID, PASSWORD, '')

    expect(reply.error).toBe(LATTICE_ERROR_MESSAGES.unknown)
    expect(captureException).toHaveBeenCalledWith(unknownError)
  })

  test('keeps waiting for a code when getting a new code fails', async () => {
    const { controller, call } = makeController(makeStore())
    connectToDevice = async () => false
    await call('connectWithCredentials', DEVICE_ID, PASSWORD, '')
    connectToDevice = async () => {
      throw latticeError(LATTICE_RESPONSE_CODE.deviceLocked)
    }

    const reply = await call('requestNewPairingCode')

    expect(reply.error).toBe(LATTICE_ERROR_MESSAGES.locked)
    expect(controller.pendingPairing).toEqual({ isReconnect: false, codeShownAt: null })
  })

  test('shows the error as a toast when the call has no request to reply to', async () => {
    const { controller, replies } = makeController(makeStore())
    connectToDevice = async () => {
      throw latticeError(LATTICE_RESPONSE_CODE.deviceLocked)
    }

    await controller.connectWithCredentials(DEVICE_ID, PASSWORD, '')

    expect(replies).toHaveLength(0)
    expect(controller.emittedErrors).toEqual([
      expect.objectContaining({ level: 'major', message: LATTICE_ERROR_MESSAGES.locked })
    ])
  })

  describe('with a Lattice1 that does not answer', () => {
    beforeEach(() => {
      jest.useFakeTimers()
    })

    afterEach(() => {
      jest.useRealTimers()
    })

    test("gives up after Ambire's timeout and ignores the late answer", async () => {
      const store = makeStore()
      const { controller, call } = makeController(store)
      const lateAnswer = makeDeferred<boolean>()
      connectToDevice = () => lateAnswer.promise

      const replyPromise = call('connectWithCredentials', DEVICE_ID, PASSWORD, '')
      await jest.advanceTimersByTimeAsync(LATTICE_REQUEST_TIMEOUT_MS)
      const reply = await replyPromise

      expect(reply.error).toBe(LATTICE_ERROR_MESSAGES.unreachable)
      expect(controller.pendingPairing).toBeNull()

      lateAnswer.resolve(true)
      await jest.advanceTimersByTimeAsync(0)

      expect(controller.walletSDK).toBeNull()
      expect(store.set).not.toHaveBeenCalled()
    })
  })
})

describe('LatticeController cancelling and forgetting', () => {
  test('cancelling closes the code screen and stops waiting for a code', async () => {
    const { controller, call } = makeController(makeStore())
    connectToDevice = async () => false
    await call('connectWithCredentials', DEVICE_ID, PASSWORD, '')

    const reply = await call('cancelPairing')

    expect(reply.ok).toBe(true)
    expect(controller.pendingPairing).toBeNull()
    // The empty pairing request that asks the Lattice1 to close the code screen
    expect(createdClients[0]!.pair).toHaveBeenCalledWith('')

    const codeReply = await call('submitPairingCode', PAIRING_CODE)
    expect(codeReply.ok).toBe(false)
    expect(createdClients[0]!.pair).toHaveBeenCalledTimes(1)
  })

  test('a connect answered after cancelling does not connect', async () => {
    const store = makeStore()
    const { controller, call } = makeController(store)
    const answer = makeDeferred<boolean>()
    connectToDevice = () => answer.promise

    const replyPromise = call('connectWithCredentials', DEVICE_ID, PASSWORD, '')
    await flushRequests()
    await call('cancelPairing')
    answer.resolve(true)
    const reply = await replyPromise

    expect(reply.error).toBe('Connecting your Lattice1 was cancelled.')
    expect(controller.walletSDK).toBeNull()
    expect(store.set).not.toHaveBeenCalled()
  })

  test('a new connect replaces the one in progress', async () => {
    const store = makeStore()
    const { controller, call } = makeController(store)
    const firstAnswer = makeDeferred<boolean>()
    connectToDevice = () => firstAnswer.promise
    const firstReplyPromise = call('connectWithCredentials', DEVICE_ID, 'first-password', '')
    await flushRequests()

    connectToDevice = async () => true
    const secondReply = await call('connectWithCredentials', DEVICE_ID, PASSWORD, '')
    firstAnswer.resolve(true)
    const firstReply = await firstReplyPromise

    expect(secondReply.res).toBe('paired')
    expect(firstReply.ok).toBe(false)
    expect(controller.walletSDK).toBe(createdClients[1])
    expect(store.set).toHaveBeenCalledTimes(1)
    expect(parseLatticeSession(store.set.mock.calls[0]![0])?.privKey).toBe(SESSION_KEY)
  })

  test('forgetting disconnects the Lattice1 and removes its saved session', async () => {
    const store = makeStore(SAVED_SESSION)
    const { controller, call } = makeController(store)
    await unlock(controller)

    const reply = await call('forgetLattice')

    expect(reply.ok).toBe(true)
    expect(store.clear).toHaveBeenCalledTimes(1)
    expect(controller.walletSDK).toBeNull()
    expect(controller.isUnlocked()).toBe(false)
  })

  test('tells when the saved Lattice1 could not be removed', async () => {
    const store = makeStore(SAVED_SESSION)
    store.clear.mockRejectedValueOnce(new Error('storage is unavailable'))
    const { call } = makeController(store)

    const reply = await call('forgetLattice')

    expect(reply.error).toBe(
      'Could not remove the saved Lattice1. Please try again or contact Ambire support.'
    )
    expect(captureException).toHaveBeenCalledWith(new Error('storage is unavailable'))
  })
})

/** Lets fire-and-forget requests to the Lattice1 settle */
const flushRequests = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('LatticeController signing and pairing at the same time', () => {
  test('a signature waiting on the Lattice1 keeps the session paired on the connect screen', async () => {
    const store = makeStore(SAVED_SESSION)
    const { controller, call } = makeController(store)
    const signingConnect = makeDeferred<boolean>()
    // The saved session's client waits, the one paired on the connect screen answers
    connectToDevice = (client) =>
      client === createdClients[0] ? signingConnect.promise : Promise.resolve(true)

    const unlockPromise = unlock(controller)
    await flushRequests()
    await call('connectWithCredentials', 'Zz99Yy', 'another-password', '')
    signingConnect.resolve(true)

    await expect(unlockPromise).rejects.toThrow(
      'Your Lattice1 connection changed while connecting to it. Please try again.'
    )
    expect(controller.walletSDK).toBe(createdClients[1])
    expect(store.clear).not.toHaveBeenCalled()
    expect(parseLatticeSession(store.set.mock.calls[0]![0])?.deviceId).toBe('Zz99Yy')
    expect(controller.signingStatus).toBeNull()
  })

  test('a Lattice1 paired while the saved session loads is not replaced by it', async () => {
    const store = makeStore(SAVED_SESSION)
    const savedSessionLoad = makeDeferred<string | null>()
    store.get.mockImplementationOnce(() => savedSessionLoad.promise)
    const { controller, call } = makeController(store)

    const unlockPromise = unlock(controller)
    await call('connectWithCredentials', 'Zz99Yy', 'another-password', '')
    savedSessionLoad.resolve(SAVED_SESSION)

    // Not connected when the signature started
    await expect(unlockPromise).resolves.toBe('JUST_UNLOCKED')
    // No client from the saved session, the paired one connected again
    expect(createdClients).toHaveLength(1)
    expect(controller.walletSDK).toBe(createdClients[0])
    expect(createdClients[0]!.connect).toHaveBeenLastCalledWith('Zz99Yy')
  })
})

describe('LatticeController code accepted, active wallet not read', () => {
  test('completes the pairing and reports the unknown error', async () => {
    const store = makeStore()
    const { controller, call } = makeController(store)
    connectToDevice = async () => false
    await call('connectWithCredentials', DEVICE_ID, PASSWORD, '')
    const readWalletError = new Error('socket hang up')
    pairWithCode = async (client) => {
      // What gridplus-sdk does: paired, then reading the active wallet fails
      client.isPaired = true
      throw readWalletError
    }

    const reply = await call('submitPairingCode', PAIRING_CODE)

    expect(reply.res).toBe('paired')
    expect(controller.pendingPairing).toBeNull()
    expect(controller.walletSDK).toBe(createdClients[0])
    expect(store.set).toHaveBeenCalledTimes(1)
    expect(captureException).toHaveBeenCalledWith(readWalletError)
  })
})

describe('LatticeController closing the code screen', () => {
  test('sends nothing when the first connect failed, as no code is shown', async () => {
    const { call } = makeController(makeStore())
    connectToDevice = async () => {
      throw latticeError(LATTICE_RESPONSE_CODE.deviceLocked)
    }

    await call('connectWithCredentials', DEVICE_ID, PASSWORD, '')
    await flushRequests()

    expect(createdClients[0]!.pair).not.toHaveBeenCalled()
  })

  test('sends nothing after a wrong code, as the Lattice1 closed the code screen', async () => {
    const { call } = makeController(makeStore())
    connectToDevice = async () => false
    await call('connectWithCredentials', DEVICE_ID, PASSWORD, '')
    await call('submitPairingCode', 'ZZZZ9999')

    await call('cancelPairing')
    await flushRequests()

    expect(createdClients[0]!.pair).toHaveBeenCalledTimes(1)
  })

  test('closes the code shown for a connect answered after cancelling', async () => {
    const { call } = makeController(makeStore())
    const answer = makeDeferred<boolean>()
    connectToDevice = () => answer.promise

    const replyPromise = call('connectWithCredentials', DEVICE_ID, PASSWORD, '')
    await flushRequests()
    await call('cancelPairing')
    // No code was shown when cancelling, so nothing was closed then
    expect(createdClients[0]!.pair).not.toHaveBeenCalled()

    answer.resolve(false)
    const reply = await replyPromise
    await flushRequests()

    expect(reply.error).toBe(PAIRING_CANCELLED_MESSAGE)
    expect(createdClients[0]!.pair).toHaveBeenCalledWith('')
  })

  test('leaves the code of a newer pairing alone when an older connect is answered late', async () => {
    const { controller, call } = makeController(makeStore())
    const firstAnswer = makeDeferred<boolean>()
    connectToDevice = () => firstAnswer.promise
    const firstReplyPromise = call('connectWithCredentials', DEVICE_ID, 'first-password', '')
    await flushRequests()

    connectToDevice = async () => false
    const secondReply = await call('connectWithCredentials', DEVICE_ID, PASSWORD, '')
    firstAnswer.resolve(false)
    await firstReplyPromise
    await flushRequests()

    expect(secondReply.res).toBe('needsCode')
    expect(createdClients[0]!.pair).not.toHaveBeenCalled()
    expect(controller.pendingPairing?.codeShownAt).toEqual(expect.any(Number))
  })

  describe('with a Lattice1 that answers a connect after the timeout', () => {
    beforeEach(() => {
      jest.useFakeTimers()
    })

    afterEach(() => {
      jest.useRealTimers()
    })

    test('closes the code it shows for the pairing that timed out', async () => {
      const { call } = makeController(makeStore())
      const lateAnswer = makeDeferred<boolean>()
      connectToDevice = () => lateAnswer.promise

      const replyPromise = call('connectWithCredentials', DEVICE_ID, PASSWORD, '')
      await jest.advanceTimersByTimeAsync(LATTICE_REQUEST_TIMEOUT_MS)
      expect((await replyPromise).error).toBe(LATTICE_ERROR_MESSAGES.unreachable)

      lateAnswer.resolve(false)
      await jest.advanceTimersByTimeAsync(0)

      expect(createdClients[0]!.pair).toHaveBeenCalledWith('')
    })

    test('closes the code it shows for the signature that timed out', async () => {
      const { controller } = makeController(makeStore(SAVED_SESSION))
      const lateAnswer = makeDeferred<boolean>()
      connectToDevice = () => lateAnswer.promise

      const unlockPromise = unlock(controller)
      // Caught right away, as it fails while the timers advance
      const unlockFailure = expect(unlockPromise).rejects.toThrow(PAIRING_CANCELLED_MESSAGE)
      await jest.advanceTimersByTimeAsync(LATTICE_REQUEST_TIMEOUT_MS)
      expect(controller.signingStatus).toBe('unavailable')

      lateAnswer.resolve(false)
      await jest.advanceTimersByTimeAsync(0)

      expect(createdClients[0]!.pair).toHaveBeenCalledWith('')
      await controller.signingCleanup()
      await unlockFailure
    })

    test('leaves the code alone when a newer connect was sent with the same client', async () => {
      const { controller, call } = makeController(makeStore())
      connectToDevice = async () => false
      await call('connectWithCredentials', DEVICE_ID, PASSWORD, '')
      await call('submitPairingCode', 'ZZZZ9999')
      const pairCallsBefore = createdClients[0]!.pair.mock.calls.length

      const firstAnswer = makeDeferred<boolean>()
      connectToDevice = () => firstAnswer.promise
      const firstReplyPromise = call('requestNewPairingCode')
      await jest.advanceTimersByTimeAsync(LATTICE_REQUEST_TIMEOUT_MS)
      expect((await firstReplyPromise).error).toBe(LATTICE_ERROR_MESSAGES.unreachable)

      const secondAnswer = makeDeferred<boolean>()
      connectToDevice = () => secondAnswer.promise
      const secondReplyPromise = call('requestNewPairingCode')
      await jest.advanceTimersByTimeAsync(0)
      // The code the Lattice1 shows may already be for the newer connect
      firstAnswer.resolve(false)
      await jest.advanceTimersByTimeAsync(0)

      expect(createdClients[0]!.pair).toHaveBeenCalledTimes(pairCallsBefore)

      secondAnswer.resolve(false)
      expect((await secondReplyPromise).res).toBe('needsCode')
      expect(controller.pendingPairing?.codeShownAt).toEqual(expect.any(Number))
    })
  })

  test('does not report the expected "pairing failed" answer, reports an unknown error', async () => {
    const { call } = makeController(makeStore())
    connectToDevice = async () => false
    await call('connectWithCredentials', DEVICE_ID, PASSWORD, '')
    await call('cancelPairing')
    await flushRequests()

    expect(captureException).not.toHaveBeenCalled()

    const closeError = new Error('socket hang up')
    pairWithCode = async () => {
      throw closeError
    }
    await call('connectWithCredentials', DEVICE_ID, PASSWORD, '')
    await call('cancelPairing')
    await flushRequests()

    expect(captureException).toHaveBeenCalledWith(closeError)
  })
})

describe('LatticeController overlapping pairing calls', () => {
  test('connecting again waits for the previous code screen to close', async () => {
    const { call } = makeController(makeStore())
    connectToDevice = async () => false
    await call('connectWithCredentials', DEVICE_ID, PASSWORD, '')
    const closeAnswer = makeDeferred<boolean>()
    pairWithCode = (_client, code) => {
      if (code === '')
        return closeAnswer.promise.then(() => {
          throw latticeError(LATTICE_RESPONSE_CODE.pairFailed)
        })
      return Promise.resolve(code === PAIRING_CODE)
    }

    const replyPromise = call('connectWithCredentials', DEVICE_ID, PASSWORD, '')
    await flushRequests()

    // Nothing new sent while the Lattice1 closes the code screen
    expect(createdClients[0]!.pair).toHaveBeenCalledWith('')
    expect(createdClients).toHaveLength(1)

    closeAnswer.resolve(true)
    const reply = await replyPromise

    expect(reply.res).toBe('needsCode')
    expect(createdClients[1]!.connect).toHaveBeenCalledTimes(1)
  })

  test('a code sent twice answers "paired" to both', async () => {
    const { call } = makeController(makeStore())
    connectToDevice = async () => false
    await call('connectWithCredentials', DEVICE_ID, PASSWORD, '')
    const firstAnswer = makeDeferred<boolean>()
    const secondAnswer = makeDeferred<boolean>()
    const answers = [firstAnswer.promise, secondAnswer.promise]
    pairWithCode = () => answers.shift()!

    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})

    const firstReplyPromise = call('submitPairingCode', PAIRING_CODE)
    const secondReplyPromise = call('submitPairingCode', PAIRING_CODE)
    firstAnswer.resolve(true)
    const firstReply = await firstReplyPromise
    // The Lattice1 no longer shows a code when the second one arrives
    secondAnswer.reject(latticeError(LATTICE_RESPONSE_CODE.pairFailed))
    const secondReply = await secondReplyPromise

    expect(firstReply.res).toBe('paired')
    expect(secondReply.res).toBe('paired')
    // Not mistaken for a failed read of the active wallet
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  describe('with a Lattice1 that does not answer the code in time', () => {
    beforeEach(() => {
      jest.useFakeTimers()
    })

    afterEach(() => {
      jest.useRealTimers()
    })

    test('keeps the code, which may still be shown, so it can be sent again', async () => {
      const { controller, call } = makeController(makeStore())
      connectToDevice = async () => false
      await call('connectWithCredentials', DEVICE_ID, PASSWORD, '')
      pairWithCode = () => new Promise(() => {})

      const replyPromise = call('submitPairingCode', PAIRING_CODE)
      await jest.advanceTimersByTimeAsync(LATTICE_REQUEST_TIMEOUT_MS)
      const reply = await replyPromise

      expect(reply.error).toBe(LATTICE_ERROR_MESSAGES.unreachable)
      expect(controller.pendingPairing?.codeShownAt).toEqual(expect.any(Number))
    })
  })
})

describe('LatticeController finding the key on the Lattice1', () => {
  const key = { meta: { deviceId: WALLET_UID.toString('hex'), index: 3 } } as never

  test('finds the key in the active wallet', async () => {
    const { controller } = makeController(makeStore(SAVED_SESSION))
    await unlock(controller)

    await expect(controller._keyIdxInCurrentWallet(key)).resolves.toBe(3)
  })

  test('connects again to read the active wallet when it is missing', async () => {
    const { controller } = makeController(makeStore(SAVED_SESSION))
    await unlock(controller)
    createdClients[0]!.getActiveWallet.mockReturnValueOnce(undefined)

    await expect(controller._keyIdxInCurrentWallet(key)).resolves.toBe(3)
    expect(createdClients[0]!.connect).toHaveBeenCalledTimes(2)
  })

  test('explains when the Lattice1 has no active wallet, even after connecting again', async () => {
    const { controller } = makeController(makeStore(SAVED_SESSION))
    await unlock(controller)
    createdClients[0]!.getActiveWallet.mockReturnValue(undefined)

    await expect(controller._keyIdxInCurrentWallet(key)).rejects.toThrow(
      'Could not read the wallet on your Lattice1. Unlock it, check that its wallet or SafeCard is set up, and try again.'
    )
    expect(createdClients[0]!.connect).toHaveBeenCalledTimes(2)
  })
})

describe('LatticeController request shown on the Lattice1', () => {
  const request = { data: {} } as never

  test('resolves with the signature once the user approves it there', async () => {
    const { controller } = makeController(makeStore(SAVED_SESSION))
    const signature = new LatticeSignature()
    await unlock(controller, signature)
    signOnLattice = () => Promise.resolve({ sig: {} })

    await expect(controller.signOnDevice(signature, request)).resolves.toEqual({ sig: {} })
    expect(createdClients[0]!.sign).toHaveBeenCalledWith(request)
  })

  test('fails once the user rejected it there', async () => {
    const { controller } = makeController(makeStore(SAVED_SESSION))
    const signature = new LatticeSignature()
    await unlock(controller, signature)
    signOnLattice = () => Promise.reject(new Error('Request declined by user'))

    await expect(controller.signOnDevice(signature, request)).rejects.toThrow(
      'Request declined by user'
    )
  })

  test('does not send a request without a connected Lattice1', async () => {
    const { controller } = makeController(makeStore())
    const signature = new LatticeSignature()
    // No saved Lattice1, so the signature waits for the user to connect it
    const unlockPromise = unlock(controller, signature)
    await flushRequests()
    expect(controller.signingStatus).toBe('needsPairing')

    await expect(controller.signOnDevice(signature, request)).rejects.toThrow(
      'Your Lattice1 is no longer connected to Ambire. Please try signing again.'
    )
    expect(createdClients).toHaveLength(0)
    controller.cancelSignature(signature)
    await expect(unlockPromise).rejects.toThrow(PAIRING_CANCELLED_MESSAGE)
  })
})

describe('LatticeController with a request the Lattice1 still shows', () => {
  const request = { data: {} } as never
  const EARLIER_REQUEST_SHOWN_MESSAGE =
    'Your Lattice1 still shows an earlier signing request. Reject it on your Lattice1, then sign again.'
  const REQUEST_SHOWN_MESSAGE =
    'Your Lattice1 shows a signing request. Approve or reject it on your Lattice1, then try again.'

  /** Sends a request the Lattice1 shows until the test answers it */
  const showRequest = async (controller: LatticeController) => {
    const answer = makeDeferred<unknown>()
    signOnLattice = () => answer.promise
    const signature = new LatticeSignature()
    await unlock(controller, signature)
    const signing = controller.signOnDevice(signature, request)
    return { signature, signing, answer }
  }

  const connectCount = () => createdClients[0]!.connect.mock.calls.length

  test('BUG: does not connect again for a new signature while the Lattice1 shows a cancelled one', async () => {
    const { controller } = makeController(makeStore(SAVED_SESSION))
    const cancelled = await showRequest(controller)
    // The Lattice1 can't take the request off its screen, so it stays there
    controller.cancelSignature(cancelled.signature)
    const connectsBefore = connectCount()

    // Sign again. Connecting would change the session, so the SDK would send the shown request
    // again once the user answers it
    await expect(unlock(controller)).rejects.toMatchObject({
      message: EARLIER_REQUEST_SHOWN_MESSAGE,
      sendCrashReport: false
    })

    expect(connectCount()).toBe(connectsBefore)
    expect(createdClients[0]!.sign).toHaveBeenCalledTimes(1)
    cancelled.answer.reject(new Error('Request declined by user'))
    await expect(cancelled.signing).rejects.toThrow('Request declined by user')
  })

  test('does not connect from the connect screen while the Lattice1 shows a request', async () => {
    const { controller, call } = makeController(makeStore(SAVED_SESSION))
    const shown = await showRequest(controller)
    const connectsBefore = connectCount()

    const reply = await call('connectSavedLattice')

    expect(reply).toEqual({
      requestId: expect.any(String),
      ok: false,
      error: REQUEST_SHOWN_MESSAGE
    })
    await expect(controller.connectForAccountList()).rejects.toThrow(REQUEST_SHOWN_MESSAGE)
    expect(connectCount()).toBe(connectsBefore)
    shown.answer.resolve({ sig: {} })
    await shown.signing
  })

  test('does not send the request of a signature that connected before another one was shown', async () => {
    const { controller } = makeController(makeStore(SAVED_SESSION))
    const connectedEarlier = new LatticeSignature()
    await unlock(controller, connectedEarlier)
    const shown = await showRequest(controller)

    await expect(controller.signOnDevice(connectedEarlier, request)).rejects.toThrow(
      EARLIER_REQUEST_SHOWN_MESSAGE
    )
    expect(createdClients[0]!.sign).toHaveBeenCalledTimes(1)
    shown.answer.resolve({ sig: {} })
    await expect(shown.signing).resolves.toEqual({ sig: {} })
  })

  test('tells the signing window while the Lattice1 shows a request, also a cancelled one', async () => {
    const { controller } = makeController(makeStore(SAVED_SESSION))
    expect(controller.isRequestShown).toBe(false)
    const shownStates: boolean[] = []
    const unsubscribe = controller.onUpdate(() => shownStates.push(controller.isRequestShown))

    const cancelled = await showRequest(controller)
    expect(controller.isRequestShown).toBe(true)
    expect(shownStates).toContain(true)
    // Cancelling in Ambire leaves it on the Lattice1's screen
    controller.cancelSignature(cancelled.signature)
    expect(controller.isRequestShown).toBe(true)

    cancelled.answer.reject(new Error('Request declined by user'))
    await cancelled.signing.catch(() => {})

    expect(controller.isRequestShown).toBe(false)
    expect(shownStates[shownStates.length - 1]).toBe(false)
    unsubscribe()
  })

  test.each([
    ['rejects it', new Error('Request declined by user')],
    ['approves it', { sig: {} }]
  ])('signs the next signature once the user %s on the Lattice1', async (_, answerOnLattice) => {
    const { controller } = makeController(makeStore(SAVED_SESSION))
    const cancelled = await showRequest(controller)
    controller.cancelSignature(cancelled.signature)

    if (answerOnLattice instanceof Error) cancelled.answer.reject(answerOnLattice)
    else cancelled.answer.resolve(answerOnLattice)
    await cancelled.signing.catch(() => {})
    signOnLattice = async () => ({ sig: {} })
    const next = new LatticeSignature()
    await unlock(controller, next)

    await expect(controller.signOnDevice(next, request)).resolves.toEqual({ sig: {} })
    expect(createdClients[0]!.sign).toHaveBeenCalledTimes(2)
  })
})

describe('LatticeController sending only the requests of the signatures it started', () => {
  const request = { data: {} } as never
  const SIGNATURE_NOT_STARTED_MESSAGE =
    'Signing with your Lattice1 could not start. Please try signing again.'

  test('does not send a request for a signature that did not connect first', async () => {
    const { controller } = makeController(makeStore(SAVED_SESSION))
    await unlock(controller)

    await expect(controller.signOnDevice(new LatticeSignature(), request)).rejects.toMatchObject({
      message: SIGNATURE_NOT_STARTED_MESSAGE,
      sendCrashReport: true
    })
    expect(createdClients[0]!.sign).not.toHaveBeenCalled()
  })

  test('does not send a request from the UI, which passes a copy of a signature', async () => {
    const { controller } = makeController(makeStore(SAVED_SESSION))
    const signature = new LatticeSignature()
    await unlock(controller, signature)
    // What a `{ type: 'method' }` dispatch passes: the data of the object, not the object itself
    const copy = JSON.parse(JSON.stringify(signature)) as LatticeSignature

    await expect(controller.signOnDevice(copy, request)).rejects.toThrow(
      SIGNATURE_NOT_STARTED_MESSAGE
    )
    await expect(
      controller.signAuthorization({
        signature: copy,
        contract: `0x${'11'.repeat(20)}`,
        chainId: 1n,
        nonce: 0n,
        signerPath: [0]
      })
    ).rejects.toThrow(SIGNATURE_NOT_STARTED_MESSAGE)
    await expect(controller.unlockForSignature(copy)).rejects.toThrow(SIGNATURE_NOT_STARTED_MESSAGE)
    expect(createdClients[0]!.sign).not.toHaveBeenCalled()
  })

  test('does not send a request for a signature that ended', async () => {
    const { controller } = makeController(makeStore(SAVED_SESSION))
    const signature = new LatticeSignature()
    await unlock(controller, signature)
    await controller.signOnDevice(signature, request)

    controller.endSignature(signature)

    await expect(controller.signOnDevice(signature, request)).rejects.toThrow(
      SIGNATURE_NOT_STARTED_MESSAGE
    )
    expect(createdClients[0]!.sign).toHaveBeenCalledTimes(1)
  })
})

describe('LatticeController cancelling a signature before the Lattice1 shows it', () => {
  const request = { data: {} } as never
  const SIGNING_CANCELLED_MESSAGE = 'Signing with your Lattice1 was cancelled.'

  /** Connects like a signer does before it sends the request to sign */
  const prepareAndSign = (controller: LatticeController, signature = new LatticeSignature()) =>
    unlock(controller, signature).then(() => controller.signOnDevice(signature, request))

  /** Waits until the SDK client was asked to connect */
  const waitUntilConnecting = async () => {
    for (let i = 0; i < 20 && !createdClients[0]?.connect.mock.calls.length; i++) {
      await new Promise((resolve) => {
        setTimeout(resolve, 0)
      })
    }
    expect(createdClients[0]!.connect).toHaveBeenCalled()
  }

  test('stops it while connecting, without waiting for the connect to end', async () => {
    const { controller } = makeController(makeStore(SAVED_SESSION))
    let finishConnecting: () => void = () => {}
    connectToDevice = () =>
      new Promise((resolve) => {
        finishConnecting = () => resolve(true)
      })
    const signing = prepareAndSign(controller)
    expect(controller.signingStatus).toBe('connecting')
    await waitUntilConnecting()

    await controller.signingCleanup()

    await expect(signing).rejects.toThrow(SIGNING_CANCELLED_MESSAGE)
    expect(controller.signingStatus).toBeNull()
    // The connect ends later, and the request still never reaches the Lattice1
    finishConnecting()
    await new Promise((resolve) => {
      setTimeout(resolve, 0)
    })
    expect(createdClients[0]!.sign).not.toHaveBeenCalled()
  })

  test('stops every signature connecting at once, without waiting for their connects', async () => {
    const { controller } = makeController(makeStore(SAVED_SESSION))
    const firstAnswer = makeDeferred<boolean>()
    const secondAnswer = makeDeferred<boolean>()
    const answers = [firstAnswer.promise, secondAnswer.promise]
    connectToDevice = () => answers.shift()!
    const firstSigning = prepareAndSign(controller)
    await flushRequests()
    const secondSigning = prepareAndSign(controller)
    await flushRequests()

    await controller.signingCleanup()

    await expect(firstSigning).rejects.toThrow(SIGNING_CANCELLED_MESSAGE)
    await expect(secondSigning).rejects.toThrow(SIGNING_CANCELLED_MESSAGE)
    firstAnswer.resolve(true)
    secondAnswer.resolve(true)
    await flushRequests()
    expect(createdClients[0]!.sign).not.toHaveBeenCalled()
  })

  test('stops it after connecting, before the request is sent', async () => {
    const { controller } = makeController(makeStore(SAVED_SESSION))
    const signature = new LatticeSignature()
    await unlock(controller, signature)

    await controller.signingCleanup()

    await expect(controller.signOnDevice(signature, request)).rejects.toThrow(
      SIGNING_CANCELLED_MESSAGE
    )
    expect(createdClients[0]!.sign).not.toHaveBeenCalled()
  })

  test('closes the code a cancelled connect makes the Lattice1 show', async () => {
    const { controller } = makeController(makeStore(SAVED_SESSION))
    // E.g. Ambire was removed from the Lattice1's Permissions
    const answer = makeDeferred<boolean>()
    connectToDevice = () => answer.promise
    const signing = prepareAndSign(controller)
    await waitUntilConnecting()
    await controller.signingCleanup()
    await expect(signing).rejects.toThrow(SIGNING_CANCELLED_MESSAGE)

    answer.resolve(false)
    await flushRequests()

    // Nothing waits for that code, so its screen is closed
    expect(createdClients[0]!.pair).toHaveBeenCalledWith('')
    expect(controller.pendingPairing).toBeNull()
  })

  test('logs a cancelled connect that fails later, instead of dropping its error', async () => {
    const { controller } = makeController(makeStore(SAVED_SESSION))
    const answer = makeDeferred<boolean>()
    connectToDevice = () => answer.promise
    const signing = prepareAndSign(controller)
    await waitUntilConnecting()
    await controller.signingCleanup()
    await expect(signing).rejects.toThrow(SIGNING_CANCELLED_MESSAGE)
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})

    // E.g. the Lattice1 is off, which the user cancelled for
    answer.reject(latticeError(LATTICE_RESPONSE_CODE.deviceLocked))
    await flushRequests()

    expect(warn).toHaveBeenCalledWith(
      'LatticeController: connecting for a cancelled signature failed',
      expect.any(Error)
    )
    // Expected, so not reported as a crash
    expect(captureException).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  test('reports an error of a cancelled connect that asks for a crash report', async () => {
    const { controller } = makeController(makeStore(SAVED_SESSION))
    const answer = makeDeferred<boolean>()
    connectToDevice = () => answer.promise
    const signing = prepareAndSign(controller)
    await waitUntilConnecting()
    await controller.signingCleanup()
    await expect(signing).rejects.toThrow(SIGNING_CANCELLED_MESSAGE)
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    const errorToReport = new ExternalSignerError('Something to report', { sendCrashReport: true })

    answer.reject(errorToReport)
    await flushRequests()

    expect(captureException).toHaveBeenCalledWith(errorToReport)
    jest.mocked(console.warn).mockRestore()
  })

  test('reports a bug that fails a cancelled connect outside the connect itself', async () => {
    const store = makeStore(SAVED_SESSION)
    const savedSession = makeDeferred<string | null>()
    store.get.mockImplementationOnce(() => savedSession.promise)
    const { controller } = makeController(store)
    const signing = prepareAndSign(controller)
    // Cancelled while the saved session loads
    await controller.signingCleanup()
    await expect(signing).rejects.toThrow(SIGNING_CANCELLED_MESSAGE)
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    const bug = new TypeError('Cannot read properties of undefined')
    jest
      .mocked(jest.requireMock<{ Client: jest.Mock }>('gridplus-sdk').Client)
      .mockImplementationOnce(() => {
        throw bug
      })

    savedSession.resolve(SAVED_SESSION)
    await flushRequests()

    expect(captureException).toHaveBeenCalledWith(bug)
    jest.mocked(console.warn).mockRestore()
  })

  test('does not connect when cancelled while the saved session loads', async () => {
    const store = makeStore(SAVED_SESSION)
    const savedSession = makeDeferred<string | null>()
    store.get.mockImplementationOnce(() => savedSession.promise)
    const { controller } = makeController(store)
    const signing = prepareAndSign(controller)
    await controller.signingCleanup()
    await expect(signing).rejects.toThrow(SIGNING_CANCELLED_MESSAGE)

    savedSession.resolve(SAVED_SESSION)
    await flushRequests()

    expect(createdClients).toHaveLength(1)
    expect(createdClients[0]!.connect).not.toHaveBeenCalled()
  })

  test('does not connect again when cancelled right after trying again', async () => {
    const { controller } = makeController(makeStore(SAVED_SESSION))
    connectToDevice = async () => {
      throw latticeError(LATTICE_RESPONSE_CODE.deviceLocked)
    }
    const signing = prepareAndSign(controller)
    await flushRequests()
    expect(controller.signingStatus).toBe('unavailable')

    // Both before the signature goes on
    controller.retrySigningConnection()
    await controller.signingCleanup()

    await expect(signing).rejects.toThrow(SIGNING_CANCELLED_MESSAGE)
    expect(createdClients[0]!.connect).toHaveBeenCalledTimes(1)
  })

  test('leaves the code for a signature started again meanwhile', async () => {
    const { controller } = makeController(makeStore(SAVED_SESSION))
    const firstAnswer = makeDeferred<boolean>()
    const secondAnswer = makeDeferred<boolean>()
    const answers = [firstAnswer.promise, secondAnswer.promise]
    connectToDevice = () => answers.shift()!
    const firstSigning = prepareAndSign(controller)
    await waitUntilConnecting()
    await controller.signingCleanup()
    await expect(firstSigning).rejects.toThrow(SIGNING_CANCELLED_MESSAGE)
    const secondSigning = prepareAndSign(controller)
    await flushRequests()

    firstAnswer.resolve(false)
    secondAnswer.resolve(false)
    await flushRequests()

    // The second signature waits for the code the Lattice1 shows
    expect(createdClients[0]!.pair).not.toHaveBeenCalled()
    expect(controller.signingStatus).toBe('needsPairing')
    await controller.signingCleanup()
    await expect(secondSigning).rejects.toThrow(PAIRING_CANCELLED_MESSAGE)
  })

  test('does not report a cancelled authorization as a crash', async () => {
    const { controller } = makeController(makeStore(SAVED_SESSION))
    const signature = new LatticeSignature()
    await unlock(controller, signature)
    await controller.signingCleanup()

    const authorization = controller.signAuthorization({
      signature,
      contract: `0x${'11'.repeat(20)}`,
      chainId: 1n,
      nonce: 0n,
      signerPath: [0]
    })

    await expect(authorization).rejects.toThrow(SIGNING_CANCELLED_MESSAGE)
    await expect(authorization).rejects.toMatchObject({ sendCrashReport: false })
    expect(createdClients[0]!.sign).not.toHaveBeenCalled()
  })

  test('signs the next signature after a cancel', async () => {
    const { controller } = makeController(makeStore(SAVED_SESSION))
    await unlock(controller)
    await controller.signingCleanup()

    await expect(prepareAndSign(controller)).resolves.toEqual({ sig: {} })
    expect(createdClients[0]!.sign).toHaveBeenCalledTimes(1)
  })

  test('signs when signing is cleaned up as it starts', async () => {
    const { controller } = makeController(makeStore(SAVED_SESSION))

    // E.g. a transaction cleans up before it signs
    await controller.signingCleanup()

    await expect(prepareAndSign(controller)).resolves.toEqual({ sig: {} })
  })

  describe('one signature at a time', () => {
    test('BUG: a cancel of one signature leaves another one connecting at the same time', async () => {
      const { controller } = makeController(makeStore(SAVED_SESSION))
      const firstAnswer = makeDeferred<boolean>()
      const secondAnswer = makeDeferred<boolean>()
      const answers = [firstAnswer.promise, secondAnswer.promise]
      connectToDevice = () => answers.shift()!
      const cancelled = new LatticeSignature()
      const cancelledSigning = prepareAndSign(controller, cancelled)
      await flushRequests()
      const otherSigning = prepareAndSign(controller)
      await flushRequests()

      controller.cancelSignature(cancelled)

      await expect(cancelledSigning).rejects.toThrow(SIGNING_CANCELLED_MESSAGE)
      firstAnswer.resolve(true)
      secondAnswer.resolve(true)
      await expect(otherSigning).resolves.toEqual({ sig: {} })
      expect(createdClients[0]!.sign).toHaveBeenCalledTimes(1)
    })

    test('BUG: a cancel of a signature that did not start leaves the one in progress', async () => {
      const { controller } = makeController(makeStore(SAVED_SESSION))
      const answer = makeDeferred<boolean>()
      connectToDevice = () => answer.promise
      const signing = prepareAndSign(controller)
      await waitUntilConnecting()

      // E.g. a transaction that never signed is closed while a message signs
      controller.cancelSignature(new LatticeSignature())
      answer.resolve(true)

      await expect(signing).resolves.toEqual({ sig: {} })
    })

    test('a cancel of another signature leaves the one waiting for the user', async () => {
      const { controller } = makeController(makeStore())
      // No saved Lattice1, so it waits for the user to connect it
      const waiting = prepareAndSign(controller)
      await flushRequests()
      expect(controller.signingStatus).toBe('needsPairing')

      controller.cancelSignature(new LatticeSignature())

      expect(controller.signingStatus).toBe('needsPairing')
      await controller.signingCleanup()
      await expect(waiting).rejects.toThrow(PAIRING_CANCELLED_MESSAGE)
    })

    test('a cancel of the signature waiting for the user stops it, so the next one can sign', async () => {
      const { controller } = makeController(makeStore())
      const signature = new LatticeSignature()
      const waiting = prepareAndSign(controller, signature)
      await flushRequests()
      expect(controller.signingStatus).toBe('needsPairing')

      controller.cancelSignature(signature)

      await expect(waiting).rejects.toThrow(PAIRING_CANCELLED_MESSAGE)
      expect(controller.signingStatus).toBeNull()
      // Not refused as "Another signature is waiting"
      const next = prepareAndSign(controller)
      await flushRequests()
      expect(controller.signingStatus).toBe('needsPairing')
      await controller.signingCleanup()
      await expect(next).rejects.toThrow(PAIRING_CANCELLED_MESSAGE)
    })

    test('a signature cancelled before it starts never connects', async () => {
      const { controller } = makeController(makeStore(SAVED_SESSION))
      const signature = new LatticeSignature()

      controller.cancelSignature(signature)

      await expect(prepareAndSign(controller, signature)).rejects.toThrow(SIGNING_CANCELLED_MESSAGE)
      expect(createdClients).toHaveLength(0)
    })

    test('a cancel of a signature that ended does nothing', async () => {
      const { controller } = makeController(makeStore(SAVED_SESSION))
      const ended = new LatticeSignature()
      await prepareAndSign(controller, ended)
      controller.endSignature(ended)

      expect(() => controller.cancelSignature(ended)).not.toThrow()
      await expect(prepareAndSign(controller)).resolves.toEqual({ sig: {} })
    })

    test('ignores a cancel from the UI, which passes a copy of a signature', async () => {
      const { controller } = makeController(makeStore(SAVED_SESSION))
      const answer = makeDeferred<boolean>()
      connectToDevice = () => answer.promise
      const signature = new LatticeSignature()
      const signing = prepareAndSign(controller, signature)
      await waitUntilConnecting()

      controller.cancelSignature(JSON.parse(JSON.stringify(signature)) as LatticeSignature)
      answer.resolve(true)

      await expect(signing).resolves.toEqual({ sig: {} })
    })
  })
})

describe('LatticeController before the wallet has a password', () => {
  test('has no saved Lattice1 and saves a paired one once it can', async () => {
    const store = makeStore(SAVED_SESSION)
    store.isReady.mockReturnValue(false)
    const { controller, call } = makeController(store)

    const reconnectReply = await call('connectSavedLattice')
    expect(reconnectReply.res).toBe('noSavedSession')
    expect(store.get).not.toHaveBeenCalled()

    const connectReply = await call('connectWithCredentials', 'Zz99Yy', 'another-password', '')
    expect(connectReply.res).toBe('paired')
    expect(store.set).not.toHaveBeenCalled()

    // The password is set, then the account list connects to the Lattice1
    store.isReady.mockReturnValue(true)
    await unlock(controller)

    expect(store.set).toHaveBeenCalledTimes(1)
    expect(parseLatticeSession(store.set.mock.calls[0]![0])?.deviceId).toBe('Zz99Yy')

    // Saved once
    await unlock(controller)
    expect(store.set).toHaveBeenCalledTimes(1)
  })

  test('tries saving again on the next connect after saving failed', async () => {
    const store = makeStore()
    store.set.mockRejectedValueOnce(new Error('storage is full'))
    const { controller, call } = makeController(store)

    await call('connectWithCredentials', DEVICE_ID, PASSWORD, '')
    await unlock(controller)

    expect(store.set).toHaveBeenCalledTimes(2)
    await expect(store.get()).resolves.toBe(SAVED_SESSION)
  })

  test('forgetting the Lattice1 drops the session waiting to be saved', async () => {
    const store = makeStore()
    store.isReady.mockReturnValue(false)
    const { controller, call } = makeController(store)
    await call('connectWithCredentials', DEVICE_ID, PASSWORD, '')

    await call('forgetLattice')
    store.isReady.mockReturnValue(true)
    const unlockPromise = unlock(controller)
    await flushRequests()
    await controller.signingCleanup()
    await expect(unlockPromise).rejects.toThrow(PAIRING_CANCELLED_MESSAGE)

    expect(store.set).not.toHaveBeenCalled()
  })
})

describe('LatticeController listing accounts', () => {
  const RANGE = [{ from: 0, to: 4 }]

  test('never waits for the user when the Lattice1 no longer knows Ambire, and keeps the session', async () => {
    const store = makeStore()
    const { controller, call } = makeController(store)
    await call('connectWithCredentials', DEVICE_ID, PASSWORD, '')
    const keyIterator = new LatticeKeyIterator({ controller })
    // Ambire removed from the Permissions on the Lattice1 while the accounts are listed
    connectToDevice = async () => false

    await expect(keyIterator.retrieve(RANGE, PATH as never)).rejects.toThrow(
      'Your Lattice1 is no longer connected to Ambire. Go back and connect it again.'
    )

    expect(controller.signingStatus).toBeNull()
    expect(store.clear).not.toHaveBeenCalled()

    // Going back offers to reconnect with only the code, the one already shown
    const reply = await call('connectSavedLattice')
    expect(reply.res).toBe('needsCode')
    expect(controller.pendingPairing?.isReconnect).toBe(true)
    expect(createdClients).toHaveLength(1)

    const codeReply = await call('submitPairingCode', PAIRING_CODE)
    expect(codeReply.res).toBe('paired')
    expect(controller.walletSDK).toBe(createdClients[0])
  })

  test('connects the saved Lattice1 after a restart, without asking the user', async () => {
    const { controller } = makeController(makeStore(SAVED_SESSION))
    const keyIterator = new LatticeKeyIterator({ controller })
    // Stops after connecting, the addresses aren't part of this test
    const addressesError = new Error('addresses not faked')
    connectToDevice = async (client) => {
      Object.assign(client, { getAddresses: jest.fn(async () => Promise.reject(addressesError)) })
      return true
    }

    await expect(keyIterator.retrieve(RANGE, PATH as never)).rejects.toThrow(addressesError)

    expect(controller.signingStatus).toBeNull()
    expect(controller.isUnlocked()).toBe(true)
  })

  test('explains when no Lattice1 is connected', async () => {
    const { controller } = makeController(makeStore())
    const keyIterator = new LatticeKeyIterator({ controller })

    await expect(keyIterator.retrieve(RANGE, PATH as never)).rejects.toThrow(
      'Your Lattice1 is no longer connected to Ambire. Go back and connect it again.'
    )
    expect(controller.signingStatus).toBeNull()
  })
})

describe('LatticeController state sent to the UI', () => {
  test('has neither the password nor the session key, while pairing and once paired', async () => {
    const { controller, call } = makeController(makeStore())
    connectToDevice = async () => false
    await call('connectWithCredentials', DEVICE_ID, PASSWORD, '')

    const pairingState = JSON.stringify(controller)

    expect(pairingState).not.toContain(PASSWORD)
    expect(pairingState).not.toContain(SESSION_KEY)
    expect(JSON.parse(pairingState)).toEqual(
      expect.objectContaining({
        name: 'LatticeController',
        pendingPairing: { isReconnect: false, codeShownAt: expect.any(Number) },
        signingStatus: null
      })
    )

    await call('submitPairingCode', PAIRING_CODE)
    const pairedState = JSON.stringify(controller)

    expect(pairedState).not.toContain(PASSWORD)
    expect(pairedState).not.toContain(SESSION_KEY)
    expect(JSON.parse(pairedState)).not.toHaveProperty('walletSDK')
  })
})

describe('normalizePairingCode', () => {
  test.each([
    ['AB12CD34', 'AB12CD34'],
    ['ab12cd34', 'AB12CD34'],
    [' AB12CD34\n', 'AB12CD34']
  ])('reads %j as %j', (input, code) => {
    expect(normalizePairingCode(input)).toBe(code)
  })

  test.each([['AB12CD3'], ['AB12CD345'], ['AB12-D34'], ['AB12 D34'], ['ÄB12CD34'], ['']])(
    'refuses %j',
    (input) => {
      expect(normalizePairingCode(input)).toBeNull()
    }
  )
})

describe("LatticeController with the user's own relay", () => {
  const SAVED_SESSION_WITH_RELAY = serializeLatticeSession({
    deviceId: DEVICE_ID,
    privKey: SESSION_KEY,
    baseUrl: CUSTOM_RELAY_URL,
    appName: APP_NAME
  })
  const requestFailure = () => new Error('Failed to make request to device:\nFailed to fetch')

  test('asks to check the relay too when pairing gets no answer through it', async () => {
    const { call } = makeController(makeStore())
    connectToDevice = async () => {
      throw requestFailure()
    }

    const reply = await call('connectWithCredentials', DEVICE_ID, PASSWORD, CUSTOM_RELAY_URL)

    expect(reply.error).toBe(`${LATTICE_ERROR_MESSAGES.noAnswer} ${RELAY_HINT}`)
    // Error messages can reach crash reports, and the address can identify the user
    expect(reply.error).not.toContain(CUSTOM_RELAY_URL)
    expect(captureException).not.toHaveBeenCalled()
  })

  test('asks to check the relay too when a code gets no answer through it', async () => {
    const { call } = makeController(makeStore())
    connectToDevice = async () => false
    await call('connectWithCredentials', DEVICE_ID, PASSWORD, CUSTOM_RELAY_URL)
    pairWithCode = async () => {
      throw requestFailure()
    }

    const reply = await call('submitPairingCode', PAIRING_CODE)

    expect(reply.error).toBe(`${LATTICE_ERROR_MESSAGES.noAnswer} ${RELAY_HINT}`)
  })

  test('asks to check the relay too when the saved Lattice1 gets no answer through it', async () => {
    const { controller } = makeController(makeStore(SAVED_SESSION_WITH_RELAY))
    connectToDevice = async () => {
      throw requestFailure()
    }

    await expect(controller.connectForAccountList()).rejects.toThrow(
      `${LATTICE_ERROR_MESSAGES.noAnswer} ${RELAY_HINT}`
    )
  })

  test('tells the signing window which relay to check while the Lattice1 is unavailable', async () => {
    const { controller } = makeController(makeStore(SAVED_SESSION_WITH_RELAY))
    connectToDevice = async () => {
      throw requestFailure()
    }

    void unlock(controller)
    await flushRequests()

    expect(controller.signingStatus).toBe('unavailable')
    expect(controller.customRelayUrl).toBe(CUSTOM_RELAY_URL)
    expect(JSON.parse(JSON.stringify(controller)).customRelayUrl).toBe(CUSTOM_RELAY_URL)
  })

  test('has no relay to check for the GridPlus relay, or once the Lattice1 is forgotten', async () => {
    const { controller, call } = makeController(makeStore(SAVED_SESSION))
    await unlock(controller)
    expect(controller.customRelayUrl).toBeNull()

    await call('connectWithCredentials', DEVICE_ID, PASSWORD, CUSTOM_RELAY_URL)
    expect(controller.customRelayUrl).toBe(CUSTOM_RELAY_URL)

    await call('forgetLattice')
    expect(controller.customRelayUrl).toBeNull()
  })

  test('leaves errors the Lattice1 answered with as they are', async () => {
    const { call } = makeController(makeStore())
    connectToDevice = async () => {
      throw latticeError(LATTICE_RESPONSE_CODE.deviceLocked)
    }

    const reply = await call('connectWithCredentials', DEVICE_ID, PASSWORD, CUSTOM_RELAY_URL)

    expect(reply.error).toBe(LATTICE_ERROR_MESSAGES.locked)
  })
})

describe('withRelayHint', () => {
  test.each([[null], [undefined], [''], [BASE_URL]])('adds nothing for %j', (relayUrl) => {
    expect(withRelayHint(LATTICE_ERROR_MESSAGES.noAnswer, relayUrl)).toBe(
      LATTICE_ERROR_MESSAGES.noAnswer
    )
  })
})

describe('normalizeRelayUrl', () => {
  test.each([
    ['', BASE_URL],
    ['   ', BASE_URL],
    ['http://192.168.1.10:3000', 'http://192.168.1.10:3000'],
    [' http://localhost:3000/ ', 'http://localhost:3000'],
    ['https://relay.example.com/lattice//', 'https://relay.example.com/lattice'],
    ['HTTPS://Relay.Example.com', 'https://relay.example.com']
  ])('reads %j as %j', (input, relayUrl) => {
    expect(normalizeRelayUrl(input)).toBe(relayUrl)
  })

  test.each([
    ['relay.example.com'],
    ['localhost:3000'],
    ['ftp://relay.example.com'],
    ['javascript:alert(1)'],
    ['https://user:pass@relay.example.com'],
    ['https://relay.example.com?device=1'],
    ['https://relay.example.com#device']
  ])('refuses %j', (input) => {
    expect(normalizeRelayUrl(input)).toBeNull()
  })
})

describe('parseLatticeSession', () => {
  test('reads a saved session', () => {
    expect(parseLatticeSession(SAVED_SESSION)).toEqual({
      deviceId: DEVICE_ID,
      privKey: SESSION_KEY,
      baseUrl: BASE_URL,
      appName: APP_NAME
    })
  })

  test.each([
    ['not JSON', `not json ${SESSION_KEY}`],
    ['not an object', '"text"'],
    ['null', 'null'],
    [
      'a missing field',
      JSON.stringify({ deviceId: DEVICE_ID, privKey: SESSION_KEY, baseUrl: BASE_URL })
    ],
    [
      'an empty field',
      JSON.stringify({ deviceId: '', privKey: SESSION_KEY, baseUrl: BASE_URL, appName: APP_NAME })
    ],
    [
      'a session key that is not 32 bytes of hex',
      JSON.stringify({ deviceId: DEVICE_ID, privKey: 'abc', baseUrl: BASE_URL, appName: APP_NAME })
    ],
    [
      'a session key with 0x',
      JSON.stringify({
        deviceId: DEVICE_ID,
        privKey: `0x${SESSION_KEY}`,
        baseUrl: BASE_URL,
        appName: APP_NAME
      })
    ]
  ])('returns null for %s, without throwing', (_case, saved) => {
    expect(parseLatticeSession(saved)).toBeNull()
  })
})

describe('LatticeController in the mobile app', () => {
  const MOBILE_APP_NAME = 'Ambire Wallet (mobile)'

  /** The Lattice modules as the mobile app loads them: they read the platform when they load */
  const loadForMobileApp = () => {
    let modules:
      | {
          LatticeController: typeof LatticeController
          LatticeSignature: typeof LatticeSignature
          errorMessages: typeof LATTICE_ERROR_MESSAGES
          normalizeRelayUrl: typeof normalizeRelayUrl
        }
      | undefined
    // The mocked env is shared by every module registry, so it is switched while they load
    const env = jest.requireMock<{ isMobile: boolean }>('@common/config/env')
    env.isMobile = true
    try {
      jest.isolateModules(() => {
        modules = {
          // eslint-disable-next-line @typescript-eslint/no-require-imports
          LatticeController: require('./LatticeController').default,
          // eslint-disable-next-line @typescript-eslint/no-require-imports
          LatticeSignature: require('./LatticeController').LatticeSignature,
          // eslint-disable-next-line @typescript-eslint/no-require-imports
          errorMessages: require('./latticePairing').LATTICE_ERROR_MESSAGES,
          // eslint-disable-next-line @typescript-eslint/no-require-imports
          normalizeRelayUrl: require('./latticePairing').normalizeRelayUrl
        }
      })
    } finally {
      env.isMobile = false
    }

    return modules!
  }

  test('pairs under its own name, with a session key of its own', async () => {
    const { LatticeController: MobileLatticeController } = loadForMobileApp()
    const store = makeStore()
    const { call } = makeController(store, MobileLatticeController)
    const mobileSessionKey = crypto
      .createHash('sha256')
      .update(
        Buffer.concat([Buffer.from(PASSWORD), Buffer.from(DEVICE_ID), Buffer.from(MOBILE_APP_NAME)])
      )
      .digest()
      .toString('hex')

    const reply = await call('connectWithCredentials', DEVICE_ID, PASSWORD, '')

    expect(reply.res).toBe('paired')
    expect(createdClients[0]!.options.name).toBe(MOBILE_APP_NAME)
    expect(createdClients[0]!.options.privKey.toString('hex')).toBe(mobileSessionKey)
    // A different key than the browser extension's, so the two never replace each other
    expect(mobileSessionKey).not.toBe(SESSION_KEY)
    expect(parseLatticeSession(store.set.mock.calls[0]![0])).toEqual({
      deviceId: DEVICE_ID,
      privKey: mobileSessionKey,
      baseUrl: BASE_URL,
      appName: MOBILE_APP_NAME
    })
  })

  test('reconnects a session saved under the name it was paired with', async () => {
    const {
      LatticeController: MobileLatticeController,
      // Of the mobile app's module, which the controller checks signatures against
      LatticeSignature: MobileLatticeSignature
    } = loadForMobileApp()
    const { controller } = makeController(makeStore(SAVED_SESSION), MobileLatticeController)

    await expect(unlock(controller, new MobileLatticeSignature())).resolves.toBe('JUST_UNLOCKED')

    expect(createdClients[0]!.options.name).toBe(APP_NAME)
    expect(createdClients[0]!.options.privKey.toString('hex')).toBe(SESSION_KEY)
  })

  test('names its own entry in the Permissions of the Lattice1 when a code fails', () => {
    const { errorMessages } = loadForMobileApp()

    expect(errorMessages.pairingFailed).toContain(`'${MOBILE_APP_NAME}'`)
    expect(errorMessages.pairingFailed).not.toContain(APP_NAME)
    expect(LATTICE_ERROR_MESSAGES.pairingFailed).toContain(`'${APP_NAME}'`)
  })

  test('takes only an https relay address, which Android and iOS allow', () => {
    const { normalizeRelayUrl: normalizeMobileRelayUrl, errorMessages } = loadForMobileApp()

    expect(normalizeMobileRelayUrl('https://relay.example.com/')).toBe('https://relay.example.com')
    expect(normalizeMobileRelayUrl('http://192.168.1.10:3000')).toBeNull()
    expect(normalizeMobileRelayUrl('')).toBe(BASE_URL)
    expect(errorMessages.invalidRelayUrl).not.toContain('http://')
  })
})
