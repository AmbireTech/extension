import { installBackgroundTimers } from './backgroundTimers'

const mockAppState = { currentState: 'background' }
const mockDelays: { delayMs: number; resolve: () => void }[] = []

jest.mock('expo', () => ({
  requireOptionalNativeModule: () => ({
    delay: (delayMs: number) =>
      new Promise<void>((resolve) => {
        mockDelays.push({ delayMs, resolve })
      })
  })
}))

jest.mock('react-native', () => ({
  Platform: { OS: 'android' },
  AppState: {
    get currentState() {
      return mockAppState.currentState
    }
  }
}))

jest.mock('@common/config/analytics/CrashAnalytics', () => ({ captureException: jest.fn() }))

const flush = () => Promise.resolve()

describe('background timers', () => {
  const realSetTimeout = global.setTimeout
  const realClearTimeout = global.clearTimeout
  // Stands in for React Native's timers, which never fire in the background
  const stalledSetTimeout = jest.fn(() => ({ id: Symbol('timeout') }))
  const stalledClearTimeout = jest.fn()

  beforeAll(() => {
    global.setTimeout = stalledSetTimeout as any
    global.clearTimeout = stalledClearTimeout as any
    installBackgroundTimers()
  })

  afterAll(() => {
    global.setTimeout = realSetTimeout
    global.clearTimeout = realClearTimeout
  })

  beforeEach(() => {
    mockDelays.length = 0
    mockAppState.currentState = 'background'
    stalledSetTimeout.mockClear()
  })

  it('runs a timeout set in the background once the native delay ends', async () => {
    const callback = jest.fn()
    setTimeout(callback, 10, 'arg')

    expect(mockDelays).toEqual([{ delayMs: 10, resolve: expect.any(Function) }])
    mockDelays[0]!.resolve()
    await flush()

    expect(callback).toHaveBeenCalledTimes(1)
    expect(callback).toHaveBeenCalledWith('arg')
  })

  it('runs it only once when the React Native timer fires too', async () => {
    const callback = jest.fn()
    setTimeout(callback, 10)
    const [[fireFromReactNative]] = stalledSetTimeout.mock.calls as unknown as [[() => void]]

    fireFromReactNative()
    mockDelays[0]!.resolve()
    await flush()

    expect(callback).toHaveBeenCalledTimes(1)
  })

  it('skips a timeout cleared before the native delay ends', async () => {
    const callback = jest.fn()
    const timeoutId = setTimeout(callback, 10)
    clearTimeout(timeoutId)

    mockDelays[0]!.resolve()
    await flush()

    expect(callback).not.toHaveBeenCalled()
  })

  it('leaves the timeouts of the open app to React Native', () => {
    mockAppState.currentState = 'active'
    setTimeout(jest.fn(), 10)

    expect(mockDelays).toHaveLength(0)
    expect(stalledSetTimeout).toHaveBeenCalledTimes(1)
  })
})
