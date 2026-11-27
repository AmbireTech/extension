import {
  getBridgeActivityState,
  startBridgeLiveActivities,
  waitForBridgesToFinish
} from './bridgeLiveActivities'

const mockAppState = { currentState: 'active' }

// Built inside the factory, because the module looks the native module up when it loads
jest.mock('expo', () => {
  const liveActivity = {
    areEnabled: jest.fn(() => true),
    start: jest.fn(async () => {}),
    end: jest.fn(async () => {})
  }
  return { requireOptionalNativeModule: () => liveActivity }
})

const mockLiveActivity = jest.requireMock('expo').requireOptionalNativeModule()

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

const createRoute = (routeStatus: string, toChainId = 42161) =>
  ({
    activeRouteId: 'route-1',
    routeStatus,
    fromAsset: { symbol: 'USDC' },
    toAsset: { symbol: 'USDC' },
    route: { fromChainId: 8453, toChainId }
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
      get activeRoutes() {
        return ctrl.routes
      },
      onUpdate: (listener: () => void) => {
        listeners.push(listener)
        return () => {}
      }
    },
    emit: () => listeners.forEach((listener) => listener())
  }
  return ctrl
}

const start = (mainCtrl: ReturnType<typeof createMainCtrl>, isAllowed = () => true) =>
  startBridgeLiveActivities({ mainCtrl: mainCtrl as any, isAllowed, onError: jest.fn() })

describe('bridge Live Activities', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockAppState.currentState = 'active'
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
    expect(mockLiveActivity.start).toHaveBeenCalledWith('route-1', 'Base → Arbitrum', {
      status: 'progress',
      title: 'Bridging USDC',
      detail: 'This usually takes a few minutes. You can close Ambire meanwhile.'
    })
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
    const task = waitForBridgesToFinish().then(() => {
      hasFinished = true
    })
    await Promise.resolve()
    expect(hasFinished).toBe(false)

    mainCtrl.routes = [createRoute('completed')]
    mainCtrl.emit()
    await task
    expect(hasFinished).toBe(true)
  })

  it('ends the Android service task at once when no bridge runs', async () => {
    await expect(waitForBridgesToFinish()).resolves.toBeUndefined()
  })
})
