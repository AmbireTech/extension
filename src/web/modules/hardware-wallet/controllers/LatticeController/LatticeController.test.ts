import crypto from 'crypto'

import { beforeEach, describe, expect, jest, test } from '@jest/globals'

import LatticeController from './LatticeController'
import { LatticeSessionStore, parseLatticeSession, serializeLatticeSession } from './latticeSession'

type FakeClientOptions = {
  name: string
  baseUrl: string
  timeout: number
  privKey: Buffer
  skipRetryOnWrongWallet: boolean
}

const WALLET_UID = Buffer.from('aa'.repeat(32), 'hex')

/** What `connect` does for the next SDK client, set per test */
let connectToDevice: (client: FakeClient) => Promise<boolean>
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

  getActiveWallet = jest.fn(() => (this.isPaired ? { uid: WALLET_UID } : undefined))

  constructor(options: FakeClientOptions) {
    this.options = options
    this.baseUrl = options.baseUrl
    this.timeout = options.timeout
    createdClients.push(this)
  }
}

jest.mock('gridplus-sdk', () => ({
  Client: jest.fn((options: FakeClientOptions) => new FakeClient(options)),
  Constants: {},
  Utils: {}
}))
jest.mock('@web/constants/browserapi', () => ({ browser: {} }))
jest.mock('@web/extension-services/background/CrashAnalytics', () => ({
  captureBackgroundException: jest.fn()
}))

import { captureBackgroundException } from '@web/extension-services/background/CrashAnalytics'

const DEVICE_ID = 'Ab12Cd'
const PASSWORD = 'connector-password'
const APP_NAME = 'Ambire Wallet (browser)'
const BASE_URL = 'https://signing.gridpl.us'
const PATH = "m/44'/60'/0'/0/<account>"

/** The key the Lattice Connector pairs, see `LatticeController._genSessionKey` */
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

/** Makes the Lattice Connector return the user's credentials, without opening it */
const mockConnector = (controller: LatticeController) =>
  jest
    .spyOn(controller, '_getCreds')
    .mockImplementation(async () => ({ deviceID: DEVICE_ID, password: PASSWORD }))

beforeEach(() => {
  createdClients.length = 0
  connectToDevice = async () => true
  jest.mocked(captureBackgroundException).mockClear()
})

describe('LatticeController saved session', () => {
  test('connects with the saved session after a restart, without the Lattice Connector', async () => {
    const store = makeStore(SAVED_SESSION)
    const controller = new LatticeController({ sessionStore: store })
    const getCreds = mockConnector(controller)

    await expect(controller.unlock(PATH)).resolves.toBe('JUST_UNLOCKED')

    expect(getCreds).not.toHaveBeenCalled()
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

  test('saves the session after connecting through the Lattice Connector, without the password', async () => {
    const store = makeStore()
    const controller = new LatticeController({ sessionStore: store })
    mockConnector(controller)

    await expect(controller.unlock(PATH)).resolves.toBe('JUST_UNLOCKED')

    expect(store.set).toHaveBeenCalledTimes(1)
    const savedSession = store.set.mock.calls[0]![0]
    expect(parseLatticeSession(savedSession)).toEqual({
      deviceId: DEVICE_ID,
      privKey: SESSION_KEY,
      baseUrl: BASE_URL,
      appName: APP_NAME
    })
    expect(savedSession).not.toContain(PASSWORD)
  })

  test('reconnects on every unlock, without reading the saved session again', async () => {
    const store = makeStore(SAVED_SESSION)
    const controller = new LatticeController({ sessionStore: store })

    await controller.unlock(PATH)
    await expect(controller.unlock(PATH)).resolves.toBe('ALREADY_UNLOCKED')

    expect(store.get).toHaveBeenCalledTimes(1)
    expect(createdClients).toHaveLength(1)
    expect(createdClients[0]!.connect).toHaveBeenCalledTimes(2)
  })

  test('forgets the saved session and connects from scratch when the Lattice no longer knows it', async () => {
    const store = makeStore(SAVED_SESSION)
    const controller = new LatticeController({ sessionStore: store })
    const getCreds = mockConnector(controller)
    // The restored session is no longer paired, the one from the Lattice Connector is
    connectToDevice = async (client) => client !== createdClients[0]

    await expect(controller.unlock(PATH)).resolves.toBe('JUST_UNLOCKED')

    expect(store.clear).toHaveBeenCalledTimes(1)
    expect(getCreds).toHaveBeenCalledTimes(1)
    expect(createdClients).toHaveLength(2)
    expect(store.set).toHaveBeenCalledTimes(1)
  })

  test('keeps the saved session when the Lattice is locked or unreachable', async () => {
    const store = makeStore(SAVED_SESSION)
    const controller = new LatticeController({ sessionStore: store })
    const getCreds = mockConnector(controller)
    connectToDevice = async () => {
      throw new Error('Device Locked')
    }

    await expect(controller.unlock(PATH)).rejects.toThrow('Device Locked')

    expect(store.clear).not.toHaveBeenCalled()
    expect(getCreds).not.toHaveBeenCalled()

    // Once unlocked, the same session connects
    connectToDevice = async () => true
    await expect(controller.unlock(PATH)).resolves.toBe('JUST_UNLOCKED')
    expect(createdClients).toHaveLength(1)
  })

  test('removes a saved session it cannot read and connects through the Lattice Connector', async () => {
    const store = makeStore('{"deviceId":"Ab12Cd"}')
    const controller = new LatticeController({ sessionStore: store })
    const getCreds = mockConnector(controller)

    await expect(controller.unlock(PATH)).resolves.toBe('JUST_UNLOCKED')

    expect(store.clear).toHaveBeenCalledTimes(1)
    expect(captureBackgroundException).toHaveBeenCalledTimes(1)
    expect(getCreds).toHaveBeenCalledTimes(1)
    expect(store.set).toHaveBeenCalledTimes(1)
  })

  test('shows a plain error and reports it when the saved session cannot be loaded', async () => {
    const store = makeStore()
    store.get.mockRejectedValueOnce(new Error('keystore: not unlocked'))
    const controller = new LatticeController({ sessionStore: store })
    const getCreds = mockConnector(controller)

    await expect(controller.unlock(PATH)).rejects.toThrow(
      'Could not load your saved Lattice1 connection. Please try again or contact Ambire support.'
    )

    expect(captureBackgroundException).toHaveBeenCalledWith(new Error('keystore: not unlocked'))
    expect(getCreds).not.toHaveBeenCalled()
  })

  test('stays connected when saving the session fails, and reports it', async () => {
    const store = makeStore()
    store.set.mockRejectedValueOnce(new Error('storage is full'))
    const controller = new LatticeController({ sessionStore: store })
    mockConnector(controller)

    await expect(controller.unlock(PATH)).resolves.toBe('JUST_UNLOCKED')

    expect(controller.isUnlocked()).toBe(true)
    expect(captureBackgroundException).toHaveBeenCalledWith(new Error('storage is full'))
  })

  test('saves nothing when the pairing did not finish in the Lattice Connector', async () => {
    const store = makeStore()
    const controller = new LatticeController({ sessionStore: store })
    mockConnector(controller)
    connectToDevice = async () => false

    await expect(controller.unlock(PATH)).rejects.toThrow(
      'Your Lattice1 is not connected to Ambire yet. Please try again and finish connecting it.'
    )

    expect(store.set).not.toHaveBeenCalled()
    expect(controller.walletSDK).toBeNull()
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
