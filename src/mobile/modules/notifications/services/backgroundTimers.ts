import { requireOptionalNativeModule } from 'expo'
import { AppState, Platform } from 'react-native'

import { captureException } from '@common/config/analytics/CrashAnalytics'

/** The delay of modules/ambire-live-activity, Android only */
interface NativeDelayModule {
  // Builds before `cancelDelay` take no id, and OTA updates still reach them
  delay?: (...args: [delayId: string, delayMs: number] | [delayMs: number]) => Promise<void>
  cancelDelay?: (delayId: string) => void
}

type TimeoutCallback = (...args: unknown[]) => void

let isInstalled = false
// How many background runs that need their timeouts to fire are going on
let backgroundRunsCount = 0

/**
 * Lets the timeouts set in the background fire there while `run` lasts, see
 * `installBackgroundTimers`. Outside of it they stop in the background as before, so the
 * controllers' recurring updates don't keep running there.
 */
export const keepTimersRunningDuring = async <T>(run: () => Promise<T>) => {
  backgroundRunsCount += 1
  try {
    return await run()
  } finally {
    backgroundRunsCount -= 1
  }
}

/**
 * React Native fires timers on screen frames, which Android stops in the background (on some
 * phones as soon as the app leaves the screen, on all with the screen off), even while a
 * foreground service keeps the app running. Then a wait or a batched RPC call never finishes.
 * So while the app is in the background and a run wrapped in `keepTimersRunningDuring` lasts,
 * each new timeout also gets a native one, and the first of the two to fire runs it. Android
 * only, called once when the bundle loads.
 */
export const installBackgroundTimers = () => {
  const nativeModule = requireOptionalNativeModule<NativeDelayModule>('AmbireLiveActivity')
  const delay = nativeModule?.delay
  const cancelDelay = nativeModule?.cancelDelay
  if (isInstalled || Platform.OS !== 'android' || !delay) return
  isInstalled = true

  const originalSetTimeout = global.setTimeout
  const originalClearTimeout = global.clearTimeout
  // The timeouts set in the background that haven't fired, with the id of each one's native delay
  const pendingTimeouts = new Map<unknown, string>()
  let lastDelayId = 0

  const cancelNativeDelay = (timeoutId: unknown) => {
    const delayId = pendingTimeouts.get(timeoutId)
    if (delayId !== undefined) cancelDelay?.(delayId)
  }

  const setTimeoutWithNativeDelay = (
    callback: TimeoutCallback,
    delayMs = 0,
    ...args: unknown[]
  ) => {
    if (AppState.currentState === 'active' || !backgroundRunsCount)
      return originalSetTimeout(callback, delayMs, ...args)

    const fire = () => {
      if (!pendingTimeouts.delete(timeoutId)) return

      originalClearTimeout(timeoutId)
      callback(...args)
    }
    const timeoutId = originalSetTimeout(() => {
      cancelNativeDelay(timeoutId)
      fire()
    }, delayMs)
    lastDelayId += 1
    const delayId = String(lastDelayId)
    pendingTimeouts.set(timeoutId, delayId)
    const nativeDelay = cancelDelay ? delay(delayId, delayMs) : delay(delayMs)
    nativeDelay.then(fire).catch((error) => {
      console.error('Background timers: a timeout failed', error)
      captureException(error)
    })

    return timeoutId
  }

  global.setTimeout = setTimeoutWithNativeDelay as typeof global.setTimeout
  global.clearTimeout = ((timeoutId: Parameters<typeof originalClearTimeout>[0]) => {
    cancelNativeDelay(timeoutId)
    pendingTimeouts.delete(timeoutId)
    originalClearTimeout(timeoutId)
  }) as typeof global.clearTimeout
}
