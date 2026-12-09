import { installBackgroundTimers, keepTimersRunningDuring } from './backgroundTimers'

const mockAppState = { currentState: 'background' }
const mockDelays: { delayId: string; delayMs: number; resolve: () => void }[] = []
const mockCancelDelay = jest.fn()

jest.mock('expo', () => ({
  requireOptionalNativeModule: () => ({
    delay: (delayId: string, delayMs: number) =>
      new Promise<void>((resolve) => {
        mockDelays.push({ delayId, delayMs, resolve })
      }),
    cancelDelay: mockCancelDelay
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

  let endBackgroundRun = () => {}
  let backgroundRun: Promise<void>

  beforeEach(() => {
    mockDelays.length = 0
    mockAppState.currentState = 'background'
    stalledSetTimeout.mockClear()
    mockCancelDelay.mockClear()
    backgroundRun = keepTimersRunningDuring(
      () =>
        new Promise<void>((resolve) => {
          endBackgroundRun = resolve
        })
    )
  })

  afterEach(async () => {
    endBackgroundRun()
    await backgroundRun
  })

  it('runs a timeout set in the background once the native delay ends', async () => {
    const callback = jest.fn()
    setTimeout(callback, 10, 'arg')

    expect(mockDelays).toEqual([
      { delayId: expect.any(String), delayMs: 10, resolve: expect.any(Function) }
    ])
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
    // the native delay is no longer needed
    expect(mockCancelDelay).toHaveBeenCalledWith(mockDelays[0]!.delayId)
  })

  it('skips a timeout cleared before the native delay ends', async () => {
    const callback = jest.fn()
    const timeoutId = setTimeout(callback, 10)
    clearTimeout(timeoutId)

    mockDelays[0]!.resolve()
    await flush()

    expect(callback).not.toHaveBeenCalled()
  })

  it('BUG: cancels the native delay of a cleared timeout', () => {
    setTimeout(jest.fn(), 10)
    const timeoutId = setTimeout(jest.fn(), 20)
    clearTimeout(timeoutId)
    // already cleared, so there is nothing left to cancel
    clearTimeout(timeoutId)

    expect(mockCancelDelay.mock.calls).toEqual([[mockDelays[1]!.delayId]])
    expect(mockDelays[0]!.delayId).not.toBe(mockDelays[1]!.delayId)
  })

  it('leaves the timeouts set in the background outside of a background run to React Native', async () => {
    endBackgroundRun()
    await backgroundRun
    setTimeout(jest.fn(), 10)

    expect(mockDelays).toHaveLength(0)
    expect(stalledSetTimeout).toHaveBeenCalledTimes(1)
  })

  it('leaves the timeouts of the open app to React Native', () => {
    mockAppState.currentState = 'active'
    setTimeout(jest.fn(), 10)

    expect(mockDelays).toHaveLength(0)
    expect(stalledSetTimeout).toHaveBeenCalledTimes(1)
  })
})
