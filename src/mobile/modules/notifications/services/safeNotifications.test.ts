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
      accountStates: { [SAFE]: { '1': { isDeployed: true } } },
      onUpdate: () => () => {}
    },
    keystore: {
      getAccountKeys: () => (isOwnerKeyImported ? [{ addr: '0xowner' }] : []),
      onUpdate: (listener: () => void) => {
        keystoreListeners.push(listener)
        return () => {}
      }
    },
    requests: {
      requestWindow: { windowProps: null as { id: number } | null },
      currentUserRequest: null as { meta: { accountAddr: string; chainId?: bigint } } | null
    },
    safe: {
      unsignedCountBySafe: {} as Record<string, Record<string, number>>,
      onUpdate: (listener: () => void) => {
        safeListeners.push(listener)
        return () => {}
      }
    },
    setCounts: (counts: Record<string, number>) => {
      ctrl.safe.unsignedCountBySafe = { [SAFE]: counts }
      safeListeners.forEach((listener) => listener())
    },
    openRequest: (meta: { accountAddr: string; chainId?: bigint } | null) => {
      ctrl.requests.requestWindow.windowProps = meta ? { id: 1 } : null
      ctrl.requests.currentUserRequest = meta && { meta }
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
  isAllowed = () => true,
  isAllowedWhileOpen = () => true
}: {
  mainCtrl?: ReturnType<typeof createMainCtrl>
  store?: ReturnType<typeof createStore>
  isAllowed?: () => boolean
  isAllowedWhileOpen?: () => boolean
} = {}) => {
  const notify = jest.fn()
  const onHasSafesToCheckChange = jest.fn()
  startSafeNotifications({
    mainCtrl: mainCtrl as any,
    store,
    isAllowed,
    isAllowedWhileOpen,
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

  it('posts the new requests, also while the app is open, and remembers what it saw', () => {
    const { mainCtrl, notify, store } = start()
    mainCtrl.setCounts({ '1': 1 })
    mainCtrl.setCounts({ '1': 3 })

    expect(notify).toHaveBeenCalledTimes(1)
    expect(notify).toHaveBeenCalledWith({
      category: 'safe',
      accountAddr: SAFE,
      title: 'Your Safe needs your signature',
      body: 'Team Safe has 2 new requests to sign on Ethereum.'
    })
    expect(JSON.parse(store.data.get('knownSafeUnsignedCounts')!)).toEqual({ [SAFE]: { '1': 3 } })
  })

  it("posts nothing about a Safe while its request is open on this device, as it's the one signing", () => {
    const { mainCtrl, notify, store } = start()
    mainCtrl.setCounts({ '1': 1 })
    mainCtrl.openRequest({ accountAddr: SAFE, chainId: 1n })

    mainCtrl.setCounts({ '1': 2 })

    expect(notify).not.toHaveBeenCalled()
    // known, so closing the request doesn't bring it back
    expect(JSON.parse(store.data.get('knownSafeUnsignedCounts')!)).toEqual({ [SAFE]: { '1': 2 } })
  })

  it('posts about a Safe while a request of another account or chain is open', () => {
    const { mainCtrl, notify } = start()
    mainCtrl.setCounts({ '1': 1 })

    mainCtrl.openRequest({ accountAddr: '0x0000000000000000000000000000000000000002', chainId: 1n })
    mainCtrl.setCounts({ '1': 2 })
    mainCtrl.openRequest({ accountAddr: SAFE, chainId: 10n })
    mainCtrl.setCounts({ '1': 3 })

    expect(notify).toHaveBeenCalledTimes(2)
  })

  it('posts once the request window is closed, even if a request is still current', () => {
    const { mainCtrl, notify } = start()
    mainCtrl.setCounts({ '1': 1 })
    mainCtrl.openRequest({ accountAddr: SAFE, chainId: 1n })
    mainCtrl.requests.requestWindow.windowProps = null

    mainCtrl.setCounts({ '1': 2 })

    expect(notify).toHaveBeenCalledTimes(1)
  })

  it('does not repeat what was known before a new app start', () => {
    const store = createStore()
    const first = start({ store })
    first.mainCtrl.setCounts({ '1': 2 })

    const second = start({ store })
    second.mainCtrl.setCounts({ '1': 2 })
    expect(second.notify).not.toHaveBeenCalled()

    second.mainCtrl.setCounts({ '1': 3 })
    expect(second.notify).toHaveBeenCalledTimes(1)
    expect(second.notify.mock.calls[0][0].body).toBe(
      'Team Safe has a new request to sign on Ethereum.'
    )
  })

  it('posts while the app is open even when the relayer notifies, but not in the background', () => {
    const { mainCtrl, notify } = start({ isAllowed: () => false })
    mainCtrl.setCounts({ '1': 1 })
    mainCtrl.setCounts({ '1': 2 })
    expect(notify).toHaveBeenCalledTimes(1)

    mockAppState.currentState = 'background'
    mainCtrl.setCounts({ '1': 3 })
    expect(notify).toHaveBeenCalledTimes(1)
  })

  it('posts in the background when the relayer does not notify', () => {
    const { mainCtrl, notify } = start({ isAllowedWhileOpen: () => false })
    mainCtrl.setCounts({ '1': 1 })
    mainCtrl.setCounts({ '1': 2 })
    expect(notify).not.toHaveBeenCalled()

    mockAppState.currentState = 'background'
    mainCtrl.setCounts({ '1': 3 })
    expect(notify).toHaveBeenCalledTimes(1)
  })

  it('posts nothing when the user turned Safe notifications off, and reports no Safes to check', () => {
    const { mainCtrl, notify, onHasSafesToCheckChange } = start({
      isAllowed: () => false,
      isAllowedWhileOpen: () => false
    })
    mainCtrl.setCounts({ '1': 1 })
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
  const createCtrl = ({
    isSafeApiEnabled = true,
    hasOwnerKey = true,
    isLoaded = true,
    areAccountStatesLoading = false,
    hasSafeState = true
  } = {}) =>
    ({
      featureFlags: {
        initialLoadPromise: isLoaded ? undefined : Promise.resolve(),
        isFeatureEnabled: () => isSafeApiEnabled
      },
      keystore: { getAccountKeys: () => (hasOwnerKey ? [{}] : []) },
      accounts: {
        areAccountStatesLoading,
        accounts: [
          { addr: SAFE, safeCreation: {} },
          { addr: '0x0000000000000000000000000000000000000002' }
        ],
        accountStates: hasSafeState
          ? { [SAFE]: { '1': { isDeployed: false }, '8453': { isDeployed: true } } }
          : {}
      }
    }) as any

  it('lists each Safe with an owner key, on the networks it is deployed on', () => {
    expect(getSignableSafes(createCtrl())).toEqual([{ chainId: 8453, address: SAFE }])
  })

  it('lists nothing without an owner key, or when the Safe API is turned off', () => {
    expect(getSignableSafes(createCtrl({ hasOwnerKey: false }))).toEqual([])
    expect(getSignableSafes(createCtrl({ isSafeApiEnabled: false }))).toEqual([])
  })

  it("doesn't know the Safes while the controllers or the account states load", () => {
    expect(getSignableSafes(createCtrl({ isLoaded: false }))).toBeNull()
    expect(getSignableSafes(createCtrl({ areAccountStatesLoading: true }))).toBeNull()
  })

  it("doesn't know the Safes before the networks of each one are known", () => {
    expect(getSignableSafes(createCtrl({ hasSafeState: false }))).toBeNull()
    // A Safe without an owner key here doesn't need its networks
    expect(getSignableSafes(createCtrl({ hasSafeState: false, hasOwnerKey: false }))).toEqual([])
  })
})
