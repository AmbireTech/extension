import {
  getBridgeActivityState,
  getLiveActivityRegistration,
  isBridgeResultShownByLiveActivity,
  startBridgeLiveActivities,
  startTransactionProgress,
  waitForProgressToFinish
} from './bridgeLiveActivities'

const mockAppState = { currentState: 'active' }

// Built inside the factory, because the module looks the native module up when it loads
jest.mock('expo', () => {
  const liveActivity = {
    areEnabled: jest.fn(() => true),
    start: jest.fn(async () => {}),
    end: jest.fn(async () => {}),
    finish: jest.fn(async () => true),
    getRouteIds: jest.fn((): string[] => []),
    tickListeners: [] as (() => void)[],
    pushTokenListeners: [] as ((event: { routeId: string; token: string }) => void)[],
    addListener: jest.fn((eventName: string, listener: any) => {
      if (eventName === 'onPushToken') liveActivity.pushTokenListeners.push(listener)
      else liveActivity.tickListeners.push(listener)
      return { remove: () => {} }
    })
  }
  return { requireOptionalNativeModule: () => liveActivity }
})

const mockLiveActivity = jest.requireMock('expo').requireOptionalNativeModule()
// Read when called, so a test can switch the platform
const mockPlatform = jest.requireMock('react-native').Platform

jest.mock('react-native', () => ({
  Platform: { OS: 'ios' },
  AppRegistry: { registerHeadlessTask: jest.fn() },
  AppState: {
    get currentState() {
      return mockAppState.currentState
    },
    addEventListener: () => ({ remove: () => {} })
  }
}))

jest.mock('@common/config/analytics/CrashAnalytics', () => ({ captureException: jest.fn() }))

jest.mock('@common/config/localization', () => ({
  __esModule: true,
  default: {
    t: (text: string, values: Record<string, string> = {}) =>
      Object.entries(values).reduce(
        (result, [key, value]) => result.split(`{{${key}}}`).join(value),
        text
      )
  }
}))

const TX_HASH = `0x${'ab'.repeat(32)}`

const createRoute = (routeStatus: string, toChainId = 42161, activeRouteId = 'route-1') =>
  ({
    activeRouteId,
    routeStatus,
    userTxHash: TX_HASH,
    fromAsset: { symbol: 'USDC' },
    toAsset: { symbol: 'USDC' },
    route: { fromChainId: 8453, toChainId, providerId: 'lifi', usedBridgeNames: ['across'] }
  }) as any

const createMainCtrl = () => {
  const listeners: (() => void)[] = []
  const ctrl = {
    routes: [] as any[],
    networks: {
      networks: [
        { chainId: 8453n, name: 'Base' },
        { chainId: 42161n, name: 'Arbitrum' }
      ]
    },
    swapAndBridge: {
      initialLoadPromise: undefined as Promise<void> | undefined,
      get activeRoutes() {
        return ctrl.routes
      },
      onUpdate: (listener: () => void) => {
        listeners.push(listener)
        return () => {}
      },
      continuouslyUpdateActiveRoutes: jest.fn(async () => {})
    },
    emit: () => listeners.forEach((listener) => listener())
  }
  return ctrl
}

const mockRelayer = {
  postLiveActivity: jest.fn(async () => {}),
  deleteLiveActivity: jest.fn(async () => {})
}

const start = (
  mainCtrl: ReturnType<typeof createMainCtrl>,
  isAllowed = () => true,
  notify = jest.fn(),
  canUseAmbireServers = () => true
) =>
  startBridgeLiveActivities({
    mainCtrl: mainCtrl as any,
    isAllowed,
    canUseAmbireServers,
    relayer: mockRelayer,
    notify,
    onError: jest.fn()
  })

const flush = () => new Promise((resolve) => setImmediate(resolve))

describe('bridge Live Activities', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockLiveActivity.tickListeners = []
    mockLiveActivity.pushTokenListeners = []
    mockAppState.currentState = 'active'
    mockPlatform.OS = 'ios'
  })

  it('shows nothing before the bridge has started', () => {
    expect(getBridgeActivityState(createRoute('ready'), () => 'Base')).toBeNull()
  })

  it('starts the card once when the bridge starts, with where it goes', () => {
    const mainCtrl = createMainCtrl()
    start(mainCtrl)
    mainCtrl.routes = [createRoute('in-progress')]
    mainCtrl.emit()
    mainCtrl.emit()

    expect(mockLiveActivity.start).toHaveBeenCalledTimes(1)
    expect(mockLiveActivity.start).toHaveBeenCalledWith(
      'route-1',
      'Base → Arbitrum',
      {
        status: 'progress',
        title: 'Bridging USDC',
        detail: 'This usually takes a few minutes. You can close Ambire meanwhile.'
      },
      true
    )
  })

  it('ends the card with the result', () => {
    const mainCtrl = createMainCtrl()
    start(mainCtrl)
    mainCtrl.routes = [createRoute('in-progress')]
    mainCtrl.emit()
    mainCtrl.routes = [createRoute('completed')]
    mainCtrl.emit()

    expect(mockLiveActivity.end).toHaveBeenCalledWith('route-1', {
      status: 'success',
      title: 'Bridge done',
      detail: 'USDC arrived on Arbitrum.'
    })
  })

  it('starts nothing for a swap on one network', () => {
    const mainCtrl = createMainCtrl()
    start(mainCtrl)
    mainCtrl.routes = [createRoute('in-progress', 8453)]
    mainCtrl.emit()

    expect(mockLiveActivity.start).not.toHaveBeenCalled()
  })

  it('starts nothing when the user turned bridge notifications off', () => {
    const mainCtrl = createMainCtrl()
    start(mainCtrl, () => false)
    mainCtrl.routes = [createRoute('in-progress')]
    mainCtrl.emit()

    expect(mockLiveActivity.start).not.toHaveBeenCalled()
  })

  it('waits for the foreground to start the card, because iOS allows it only there', () => {
    const mainCtrl = createMainCtrl()
    start(mainCtrl)
    mockAppState.currentState = 'background'
    mainCtrl.routes = [createRoute('in-progress')]
    mainCtrl.emit()
    expect(mockLiveActivity.start).not.toHaveBeenCalled()

    mockAppState.currentState = 'active'
    mainCtrl.emit()
    expect(mockLiveActivity.start).toHaveBeenCalledTimes(1)
  })

  it('keeps the Android service task running until the last bridge finishes', async () => {
    const mainCtrl = createMainCtrl()
    start(mainCtrl)
    mainCtrl.routes = [createRoute('in-progress')]
    mainCtrl.emit()

    let hasFinished = false
    const task = waitForProgressToFinish().then(() => {
      hasFinished = true
    })
    await Promise.resolve()
    expect(hasFinished).toBe(false)

    mainCtrl.routes = [createRoute('completed')]
    mainCtrl.emit()
    await task
    expect(hasFinished).toBe(true)
  })

  it('ends the card and the Android service task of a bridge dismissed while it runs', async () => {
    const mainCtrl = createMainCtrl()
    start(mainCtrl)
    mainCtrl.routes = [createRoute('in-progress', 42161, 'dismissed-1')]
    mainCtrl.emit()
    const task = waitForProgressToFinish()

    mainCtrl.routes = []
    mainCtrl.emit()
    mainCtrl.emit()

    await task
    expect(mockLiveActivity.end).toHaveBeenCalledTimes(1)
    expect(mockLiveActivity.end).toHaveBeenCalledWith('dismissed-1', {
      status: 'unknown',
      title: 'Check your bridge',
      detail: "Ambire can't follow it anymore. You'll find how it went in Activity."
    })
  })

  it("doesn't end a finished bridge's card again when its route is removed", () => {
    const mainCtrl = createMainCtrl()
    start(mainCtrl)
    mainCtrl.routes = [createRoute('in-progress', 42161, 'removed-1')]
    mainCtrl.emit()
    mainCtrl.routes = [createRoute('completed', 42161, 'removed-1')]
    mainCtrl.emit()

    mainCtrl.routes = []
    mainCtrl.emit()

    expect(mockLiveActivity.end).toHaveBeenCalledTimes(1)
    expect(mockLiveActivity.end).toHaveBeenCalledWith(
      'removed-1',
      expect.objectContaining({ status: 'success' })
    )
  })

  describe('on Android', () => {
    beforeEach(() => {
      mockPlatform.OS = 'android'
    })

    // Started from the foreground, then the app goes to the background
    const startInBackground = (routeId: string, notify = jest.fn()) => {
      const mainCtrl = createMainCtrl()
      start(mainCtrl, () => true, notify)
      mainCtrl.routes = [createRoute('in-progress', 42161, routeId)]
      mainCtrl.emit()
      mockAppState.currentState = 'background'
      return mainCtrl
    }

    it('turns the progress into the result when the bridge finishes in the background', async () => {
      const notify = jest.fn()
      const mainCtrl = startInBackground('android-1', notify)
      expect(isBridgeResultShownByLiveActivity('android-1')).toBe(true)

      mainCtrl.routes = [createRoute('completed', 42161, 'android-1')]
      mainCtrl.emit()
      await flush()

      expect(mockLiveActivity.finish).toHaveBeenCalledWith('android-1', {
        status: 'success',
        title: 'Bridge done',
        detail: 'USDC arrived on Arbitrum.'
      })
      expect(mockLiveActivity.end).not.toHaveBeenCalled()
      expect(notify).not.toHaveBeenCalled()
    })

    it('posts the result itself when the phone no longer shows the progress', async () => {
      mockLiveActivity.finish.mockResolvedValueOnce(false)
      const notify = jest.fn()
      const mainCtrl = startInBackground('android-2', notify)

      mainCtrl.routes = [createRoute('refunded', 42161, 'android-2')]
      mainCtrl.emit()
      await flush()

      expect(notify).toHaveBeenCalledWith({
        category: 'bridges',
        title: 'Bridge refunded',
        body: 'USDC went back to your account.'
      })
    })

    it('only removes the progress when the bridge finishes while the app is open', () => {
      const mainCtrl = startInBackground('android-3')
      mockAppState.currentState = 'active'

      mainCtrl.routes = [createRoute('completed', 42161, 'android-3')]
      mainCtrl.emit()

      expect(mockLiveActivity.end).toHaveBeenCalledTimes(1)
      expect(mockLiveActivity.finish).not.toHaveBeenCalled()
    })

    it('checks the bridges on every tick of the service, only in the background', () => {
      const mainCtrl = startInBackground('android-4')
      const [tick] = mockLiveActivity.tickListeners

      tick()
      expect(mainCtrl.swapAndBridge.continuouslyUpdateActiveRoutes).toHaveBeenCalledTimes(1)

      mockAppState.currentState = 'active'
      tick()
      expect(mainCtrl.swapAndBridge.continuouslyUpdateActiveRoutes).toHaveBeenCalledTimes(1)

      mainCtrl.routes = [createRoute('completed', 42161, 'android-4')]
      mainCtrl.emit()
    })
  })

  it('leaves the result of an iOS bridge to the regular notification', () => {
    const mainCtrl = createMainCtrl()
    start(mainCtrl)
    mainCtrl.routes = [createRoute('in-progress', 42161, 'ios-1')]
    mainCtrl.emit()

    expect(isBridgeResultShownByLiveActivity('ios-1')).toBe(false)
    expect(mockLiveActivity.addListener).not.toHaveBeenCalledWith(
      'onBackgroundTick',
      expect.anything()
    )

    mainCtrl.routes = [createRoute('completed', 42161, 'ios-1')]
    mainCtrl.emit()
  })

  it('ends the card of a bridge the app no longer knows, once the routes loaded', async () => {
    const mainCtrl = createMainCtrl()
    let finishLoading = () => {}
    mainCtrl.swapAndBridge.initialLoadPromise = new Promise<void>((resolve) => {
      finishLoading = resolve
    })
    mockLiveActivity.getRouteIds.mockReturnValue(['lost-route', 'restored-route'])
    start(mainCtrl)
    await flush()
    expect(mockLiveActivity.end).not.toHaveBeenCalled()

    mainCtrl.routes = [createRoute('in-progress', 42161, 'restored-route')]
    finishLoading()
    await flush()

    expect(mockLiveActivity.end).toHaveBeenCalledTimes(1)
    expect(mockLiveActivity.end).toHaveBeenCalledWith('lost-route', {
      status: 'unknown',
      title: 'Check your bridge',
      detail: "Ambire can't follow it anymore. You'll find how it went in Activity."
    })
    mockLiveActivity.getRouteIds.mockReturnValue([])
    mainCtrl.routes = [createRoute('completed', 42161, 'restored-route')]
    mainCtrl.emit()
  })

  describe('ended by the relayer while the app is closed (iOS)', () => {
    const startWithPushToken = (routeId: string, canUseAmbireServers = () => true) => {
      const mainCtrl = createMainCtrl()
      start(mainCtrl, () => true, jest.fn(), canUseAmbireServers)
      mainCtrl.routes = [createRoute('in-progress', 42161, routeId)]
      mainCtrl.emit()
      mockLiveActivity.pushTokenListeners.forEach((listener: any) =>
        listener({ routeId, token: 'f00d' })
      )
      return mainCtrl
    }

    it('starts the card to be updated by push and registers it with the relayer', () => {
      const mainCtrl = startWithPushToken('push-1')

      expect(mockLiveActivity.start).toHaveBeenCalledWith(
        'push-1',
        'Base → Arbitrum',
        expect.objectContaining({ status: 'progress' }),
        true
      )
      expect(mockRelayer.postLiveActivity).toHaveBeenCalledTimes(1)
      expect(mockRelayer.postLiveActivity).toHaveBeenCalledWith({
        token: 'f00d',
        provider: 'lifi',
        txHash: TX_HASH,
        bridge: 'across',
        fromChainId: 8453,
        toChainId: 42161,
        endStates: {
          success: { status: 'success', title: 'Bridge done', detail: 'USDC arrived on Arbitrum.' },
          refunded: {
            status: 'refunded',
            title: 'Bridge refunded',
            detail: 'USDC went back to your account.'
          },
          failure: {
            status: 'failure',
            title: 'Bridge failed',
            detail: 'Open Ambire to see what to do.'
          }
        }
      })

      mainCtrl.emit()
      expect(mockRelayer.postLiveActivity).toHaveBeenCalledTimes(1)
      mainCtrl.routes = [createRoute('completed', 42161, 'push-1')]
      mainCtrl.emit()
    })

    it('registers it again when the transaction changes', () => {
      const mainCtrl = startWithPushToken('push-2')
      const newTxHash = `0x${'cd'.repeat(32)}`
      mainCtrl.routes = [{ ...createRoute('in-progress', 42161, 'push-2'), userTxHash: newTxHash }]
      mainCtrl.emit()

      expect(mockRelayer.postLiveActivity).toHaveBeenCalledTimes(2)
      expect(mockRelayer.postLiveActivity).toHaveBeenLastCalledWith(
        expect.objectContaining({ txHash: newTxHash })
      )
      mainCtrl.routes = [createRoute('completed', 42161, 'push-2')]
      mainCtrl.emit()
    })

    it('removes it from the relayer when the app ends the card itself', () => {
      const mainCtrl = startWithPushToken('push-3')
      mainCtrl.routes = [createRoute('completed', 42161, 'push-3')]
      mainCtrl.emit()

      expect(mockRelayer.deleteLiveActivity).toHaveBeenCalledWith('f00d')
    })

    it('removes it from the relayer when the bridge is dismissed', () => {
      const mainCtrl = startWithPushToken('push-5')
      mainCtrl.routes = []
      mainCtrl.emit()

      expect(mockRelayer.deleteLiveActivity).toHaveBeenCalledWith('f00d')
    })

    it('leaves the card to the app when Use Ambire servers is off', () => {
      const mainCtrl = createMainCtrl()
      start(
        mainCtrl,
        () => true,
        jest.fn(),
        () => false
      )
      mainCtrl.routes = [createRoute('in-progress', 42161, 'push-4')]
      mainCtrl.emit()

      expect(mockLiveActivity.start).toHaveBeenCalledWith(
        'push-4',
        'Base → Arbitrum',
        expect.anything(),
        false
      )
      mainCtrl.routes = [createRoute('completed', 42161, 'push-4')]
      mainCtrl.emit()
    })

    it('registers a Bungee bridge by its quote id', () => {
      const route = createRoute('in-progress')
      const bungeeRoute = {
        ...route,
        route: { ...route.route, providerId: 'socketv3', routeId: 'quote-1', usedBridgeNames: [] }
      }

      expect(getLiveActivityRegistration(bungeeRoute, 'f00d', () => 'Base')).toMatchObject({
        provider: 'bungee',
        quoteId: 'quote-1',
        txHash: TX_HASH,
        endStates: {
          failure: {
            status: 'failure',
            title: 'Bridge failed',
            detail: 'Open Ambire to see what to do.'
          }
        }
      })
    })

    it('registers nothing for a bridge the relayer cannot follow', () => {
      const route = createRoute('in-progress')
      expect(getLiveActivityRegistration(route, 'f00d', () => 'Base')).not.toBeNull()
      expect(
        getLiveActivityRegistration(
          { ...route, route: { ...route.route, providerId: 'socket' } },
          'f00d',
          () => 'Base'
        )
      ).toBeNull()
      expect(
        getLiveActivityRegistration({ ...route, userTxHash: '0x12' }, 'f00d', () => 'Base')
      ).toBeNull()
      expect(
        getLiveActivityRegistration(
          { ...route, route: { ...route.route, usedBridgeNames: [] } },
          'f00d',
          () => 'Base'
        )
      ).toBeNull()
    })
  })

  it('ends the Android service task at once when no bridge runs', async () => {
    await expect(waitForProgressToFinish()).resolves.toBeUndefined()
  })
})

describe('Android transaction progress', () => {
  const createOp = (id: string, identifier = `txn-${id}`) => ({
    id,
    accountAddr: '0x1',
    chainId: 8453n,
    identifiedBy: { identifier }
  })

  const createTransactionCtrl = () => {
    const listeners: (() => void)[] = []
    const ctrl = {
      pendingOps: [] as any[],
      routes: [] as any[],
      networks: { networks: [{ chainId: 8453n, name: 'Base' }] },
      activity: {
        get broadcastedButNotConfirmed() {
          return { '0x1': ctrl.pendingOps }
        },
        onUpdate: (listener: () => void) => {
          listeners.push(listener)
          return () => {}
        }
      },
      swapAndBridge: {
        get activeRoutes() {
          return ctrl.routes
        }
      },
      updateAccountsOpsStatuses: jest.fn(async () => {}),
      emit: () => listeners.forEach((listener) => listener())
    }
    return ctrl
  }

  const startProgress = (
    mainCtrl: ReturnType<typeof createTransactionCtrl>,
    isAllowed = () => true
  ) => startTransactionProgress({ mainCtrl: mainCtrl as any, isAllowed, onError: jest.fn() })

  beforeEach(() => {
    jest.clearAllMocks()
    mockLiveActivity.tickListeners = []
    mockAppState.currentState = 'active'
    mockPlatform.OS = 'android'
  })

  it('shows a pending transaction once, with its network', () => {
    const mainCtrl = createTransactionCtrl()
    startProgress(mainCtrl)
    mainCtrl.pendingOps = [createOp('op-1')]
    mainCtrl.emit()
    mainCtrl.emit()

    expect(mockLiveActivity.start).toHaveBeenCalledTimes(1)
    expect(mockLiveActivity.start).toHaveBeenCalledWith('transaction-op-1', 'On Base', {
      status: 'progress',
      title: 'Confirming your transaction',
      detail: ''
    })

    mainCtrl.pendingOps = []
    mainCtrl.emit()
  })

  it('removes the progress and ends the service task once the transaction is done', async () => {
    const mainCtrl = createTransactionCtrl()
    startProgress(mainCtrl)
    mainCtrl.pendingOps = [createOp('op-2')]
    mainCtrl.emit()
    mockAppState.currentState = 'background'

    const task = waitForProgressToFinish()
    mainCtrl.pendingOps = []
    mainCtrl.emit()
    await task

    expect(mockLiveActivity.end).toHaveBeenCalledWith('transaction-op-2', expect.anything())
  })

  it('checks the transactions on every tick of the service, only in the background', () => {
    const mainCtrl = createTransactionCtrl()
    startProgress(mainCtrl)
    const [tick] = mockLiveActivity.tickListeners

    mockAppState.currentState = 'background'
    tick()
    // Nothing pending, so nothing to check
    expect(mainCtrl.updateAccountsOpsStatuses).not.toHaveBeenCalled()

    mockAppState.currentState = 'active'
    mainCtrl.pendingOps = [createOp('op-3')]
    mainCtrl.emit()
    tick()
    expect(mainCtrl.updateAccountsOpsStatuses).not.toHaveBeenCalled()

    mockAppState.currentState = 'background'
    tick()
    expect(mainCtrl.updateAccountsOpsStatuses).toHaveBeenCalledTimes(1)

    mainCtrl.pendingOps = []
    mainCtrl.emit()
  })

  it("starts nothing from the background, when they're off, or for a bridge's transaction", () => {
    const mainCtrl = createTransactionCtrl()
    let isAllowed = false
    startProgress(mainCtrl, () => isAllowed)
    mainCtrl.pendingOps = [createOp('op-4')]
    mainCtrl.emit()

    isAllowed = true
    mockAppState.currentState = 'background'
    mainCtrl.emit()

    mockAppState.currentState = 'active'
    mainCtrl.routes = [{ ...createRoute('in-progress'), identifiedBy: { identifier: 'txn-op-4' } }]
    mainCtrl.emit()

    expect(mockLiveActivity.start).not.toHaveBeenCalled()
  })

  it('does nothing on iOS, which has no transaction progress', () => {
    mockPlatform.OS = 'ios'
    const mainCtrl = createTransactionCtrl()
    startProgress(mainCtrl)
    mainCtrl.pendingOps = [createOp('op-5')]
    mainCtrl.emit()

    expect(mockLiveActivity.start).not.toHaveBeenCalled()
    expect(mockLiveActivity.addListener).not.toHaveBeenCalled()
  })
})
