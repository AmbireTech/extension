import { requireOptionalNativeModule } from 'expo'
import { AppState, Platform } from 'react-native'

import { captureException } from '@common/config/analytics/CrashAnalytics'

/** The delay of modules/ambire-live-activity, Android only */
interface NativeDelayModule {
  delay?: (delayMs: number) => Promise<void>
}

type TimeoutCallback = (...args: unknown[]) => void

let isInstalled = false

/**
 * React Native fires timers on screen frames, which Android stops in the background (on some
 * phones as soon as the app leaves the screen, on all with the screen off), even while a
 * foreground service keeps the app running. Then a wait or a batched RPC call never finishes.
 * So while the app is in the background, each new timeout also gets a native one, and the
 * first of the two to fire runs it. Android only, called once when the bundle loads.
 */
export const installBackgroundTimers = () => {
  const delay = requireOptionalNativeModule<NativeDelayModule>('AmbireLiveActivity')?.delay
  if (isInstalled || Platform.OS !== 'android' || !delay) return
  isInstalled = true

  const originalSetTimeout = global.setTimeout
  const originalClearTimeout = global.clearTimeout
  // The timeouts set in the background that haven't fired, with the function that fires each
  const pendingTimeouts = new Map<unknown, () => void>()

  const setTimeoutWithNativeDelay = (
    callback: TimeoutCallback,
    delayMs = 0,
    ...args: unknown[]
  ) => {
    if (AppState.currentState === 'active') return originalSetTimeout(callback, delayMs, ...args)

    const fire = () => {
      if (!pendingTimeouts.delete(timeoutId)) return

      originalClearTimeout(timeoutId)
      callback(...args)
    }
    const timeoutId = originalSetTimeout(fire, delayMs)
    pendingTimeouts.set(timeoutId, fire)
    delay(delayMs)
      .then(fire)
      .catch((error) => {
        console.error('Background timers: a timeout failed', error)
        captureException(error)
      })

    return timeoutId
  }

  global.setTimeout = setTimeoutWithNativeDelay as typeof global.setTimeout
  global.clearTimeout = ((timeoutId: Parameters<typeof originalClearTimeout>[0]) => {
    pendingTimeouts.delete(timeoutId)
    originalClearTimeout(timeoutId)
  }) as typeof global.clearTimeout
}
