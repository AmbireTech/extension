import {
  getNewSafeRequests,
  getSignableSafes,
  mergeSafeCounts,
  startSafeNotifications
} from './safeNotifications'

const mockAppState = { currentState: 'active' }

jest.mock('react-native', () => ({
  AppState: {
    get currentState() {
      return mockAppState.currentState
    },
    addEventListener: () => ({ remove: () => {} })
  }
}))

jest.mock('@common/config/localization', () => ({
  __esModule: true,
  default: {
    t: (text: string, values: Record<string, string | number> = {}) =>
      Object.entries(values).reduce(
        (result, [key, value]) => result.split(`{{${key}}}`).join(String(value)),
        text
      )
  }
}))

const SAFE = '0x0000000000000000000000000000000000000001'

const createStore = () => {
  const data = new Map<string, string>()
  return {
    data,
    getString: (key: string) => data.get(key),
    set: (key: string, value: string) => data.set(key, value)
  }
}

const createMainCtrl = ({ hasOwnerKey = true } = {}) => {
  const safeListeners: (() => void)[] = []
  const keystoreListeners: (() => void)[] = []
  let isOwnerKeyImported = hasOwnerKey
  const ctrl = {
    networks: { networks: [{ chainId: 1n, name: 'Ethereum' }] },
    accounts: {
      accounts: [{ addr: SAFE, safeCreation: {}, preferences: { label: 'Team Safe' } }],
      onUpdate: () => () => {}
    },
    keystore: {
      getAccountKeys: () => (isOwnerKeyImported ? [{ addr: '0xowner' }] : []),
      onUpdate: (listener: () => void) => {
        keystoreListeners.push(listener)
        return () => {}
      }
    },
    safe: {
      pendingCountBySafe: {} as Record<string, Record<string, number>>,
      onUpdate: (listener: () => void) => {
        safeListeners.push(listener)
        return () => {}
      }
    },
    setCounts: (counts: Record<string, number>) => {
      ctrl.safe.pendingCountBySafe = { [SAFE]: counts }
      safeListeners.forEach((listener) => listener())
    },
    importOwnerKey: () => {
      isOwnerKeyImported = true
      keystoreListeners.forEach((listener) => listener())
    }
  }
  return ctrl
}

const start = ({
  mainCtrl = createMainCtrl(),
  store = createStore(),
  isAllowed = () => true
}: {
  mainCtrl?: ReturnType<typeof createMainCtrl>
  store?: ReturnType<typeof createStore>
  isAllowed?: () => boolean
} = {}) => {
  const notify = jest.fn()
  const onHasSafesToCheckChange = jest.fn()
  startSafeNotifications({
    mainCtrl: mainCtrl as any,
    store,
    isAllowed,
    subscribeToSettings: () => () => {},
    notify,
    onHasSafesToCheckChange,
    onError: jest.fn()
  })
  return { mainCtrl, store, notify, onHasSafesToCheckChange }
}

describe('Safe notifications', () => {
  afterEach(() => {
    mockAppState.currentState = 'active'
  })

  it('finds only the counts that grew, and treats a first sighting as known', () => {
    expect(getNewSafeRequests({ [SAFE]: { '1': 1 } }, { [SAFE]: { '1': 3, '10': 2 } })).toEqual([
      { safeAddr: SAFE, chainId: '1', count: 2 }
    ])
    expect(getNewSafeRequests({ [SAFE]: { '1': 3 } }, { [SAFE]: { '1': 1 } })).toEqual([])
  })

  it('keeps the known counts of the Safes that were not fetched yet', () => {
    const other = '0x0000000000000000000000000000000000000002'
    expect(
      mergeSafeCounts({ [SAFE]: { '1': 1 }, [other]: { '1': 4 } }, { [SAFE]: { '10': 2 } })
    ).toEqual({ [SAFE]: { '1': 1, '10': 2 }, [other]: { '1': 4 } })
  })

  it('posts nothing while the app is open, but remembers what it saw', () => {
    const { mainCtrl, notify, store } = start()
    mainCtrl.setCounts({ '1': 1 })
    mainCtrl.setCounts({ '1': 2 })

    expect(notify).not.toHaveBeenCalled()
    expect(JSON.parse(store.data.get('knownSafePendingCounts')!)).toEqual({ [SAFE]: { '1': 2 } })
  })

  it('posts the new requests that arrive while the app is in the background', () => {
    const { mainCtrl, notify } = start()
    mainCtrl.setCounts({ '1': 1 })
    mockAppState.currentState = 'background'
    mainCtrl.setCounts({ '1': 3 })

    expect(notify).toHaveBeenCalledTimes(1)
    expect(notify).toHaveBeenCalledWith({
      category: 'safe',
      title: 'Your Safe needs your signature',
      body: 'Team Safe has 2 new requests to sign on Ethereum.'
    })
  })

  it('does not repeat what was known before a new app start in the background', () => {
    const store = createStore()
    const first = start({ store })
    first.mainCtrl.setCounts({ '1': 2 })

    mockAppState.currentState = 'background'
    const second = start({ store })
    second.mainCtrl.setCounts({ '1': 2 })
    expect(second.notify).not.toHaveBeenCalled()

    second.mainCtrl.setCounts({ '1': 3 })
    expect(second.notify).toHaveBeenCalledTimes(1)
    expect(second.notify.mock.calls[0][0].body).toBe(
      'Team Safe has a new request to sign on Ethereum.'
    )
  })

  it('posts nothing when the user turned Safe notifications off, and reports no Safes to check', () => {
    const { mainCtrl, notify, onHasSafesToCheckChange } = start({ isAllowed: () => false })
    mainCtrl.setCounts({ '1': 1 })
    mockAppState.currentState = 'background'
    mainCtrl.setCounts({ '1': 2 })

    expect(notify).not.toHaveBeenCalled()
    expect(onHasSafesToCheckChange).toHaveBeenLastCalledWith(false)
  })

  it('reports a Safe to check only when one of its owners is imported', () => {
    expect(start().onHasSafesToCheckChange).toHaveBeenLastCalledWith(true)
    expect(
      start({ mainCtrl: createMainCtrl({ hasOwnerKey: false }) }).onHasSafesToCheckChange
    ).toHaveBeenLastCalledWith(false)
  })

  it('BUG: reports a Safe to check once an owner of it is imported later', () => {
    const { mainCtrl, onHasSafesToCheckChange } = start({
      mainCtrl: createMainCtrl({ hasOwnerKey: false })
    })
    mainCtrl.importOwnerKey()

    expect(onHasSafesToCheckChange).toHaveBeenLastCalledWith(true)
  })
})

describe('getSignableSafes', () => {
  const SAFE = '0x0000000000000000000000000000000000000001'
  const createCtrl = ({ isSafeApiEnabled = true, hasOwnerKey = true } = {}) =>
    ({
      featureFlags: { isFeatureEnabled: () => isSafeApiEnabled },
      keystore: { getAccountKeys: () => (hasOwnerKey ? [{}] : []) },
      accounts: {
        accounts: [
          { addr: SAFE, safeCreation: {} },
          { addr: '0x0000000000000000000000000000000000000002' }
        ],
        accountStates: {
          [SAFE]: { '1': { isDeployed: false }, '8453': { isDeployed: true } }
        }
      }
    }) as any

  it('lists each Safe with an owner key, on the networks it is deployed on', () => {
    expect(getSignableSafes(createCtrl())).toEqual([{ chainId: 8453, address: SAFE }])
  })

  it('lists nothing without an owner key, or when the Safe API is turned off', () => {
    expect(getSignableSafes(createCtrl({ hasOwnerKey: false }))).toEqual([])
    expect(getSignableSafes(createCtrl({ isSafeApiEnabled: false }))).toEqual([])
  })
})
