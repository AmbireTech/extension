import * as BackgroundTask from 'expo-background-task'
import * as Notifications from 'expo-notifications'
import * as TaskManager from 'expo-task-manager'
import { AppState } from 'react-native'

import { captureException } from '@common/config/analytics/CrashAnalytics'
import { initControllerHost, refreshInBackground } from '@mobile/services/controllerHost'
import { CONTROLLER_HOST_CONFIG } from '@mobile/services/controllerHost/config'

import { BACKGROUND_CHECK_TASK, WAKE_UP_PUSH_TASK } from './backgroundChecksRegistration'
import { installBackgroundTimers, keepTimersRunningDuring } from './backgroundTimers'
import { hasPendingActivity, hasSafesToCheck } from './pendingActivityFlag'

// Before anything runs in the background, so its waits and network calls finish there
installBackgroundTimers()

// iOS gives a background run about 30 seconds and ends the app if it takes longer
const BACKGROUND_CHECK_TIME_LIMIT_MS = 25_000

/**
 * Starts the controllers when something is pending or there are Safes to check, asks them for
 * the latest statuses and lets the watchers post what changed. Returns whether it checked anything.
 */
const runBackgroundCheck = async () => {
  // While the app is open the screen shows everything, and the controllers poll anyway
  if (AppState.currentState === 'active') return false

  const shouldCheckActivity = hasPendingActivity()
  const shouldCheckSafes = hasSafesToCheck()
  if (!shouldCheckActivity && !shouldCheckSafes) return false

  initControllerHost(CONTROLLER_HOST_CONFIG)

  let timeout: ReturnType<typeof setTimeout> | undefined
  await keepTimersRunningDuring(async () => {
    try {
      await Promise.race([
        refreshInBackground({ shouldCheckActivity, shouldCheckSafes }),
        new Promise<void>((resolve) => {
          timeout = setTimeout(resolve, BACKGROUND_CHECK_TIME_LIMIT_MS)
        })
      ])
    } finally {
      clearTimeout(timeout)
    }
  })

  return true
}

const reportFailure = (error: unknown) => {
  console.error('Notifications: the background check failed', error)
  captureException(error)
}

// Defined when the bundle loads, because the system can start the app only to run them
TaskManager.defineTask(BACKGROUND_CHECK_TASK, async () => {
  try {
    await runBackgroundCheck()
    return BackgroundTask.BackgroundTaskResult.Success
  } catch (error) {
    reportFailure(error)
    return BackgroundTask.BackgroundTaskResult.Failed
  }
})

TaskManager.defineTask(WAKE_UP_PUSH_TASK, async () => {
  try {
    const hasChecked = await runBackgroundCheck()
    return hasChecked
      ? Notifications.BackgroundNotificationTaskResult.NewData
      : Notifications.BackgroundNotificationTaskResult.NoData
  } catch (error) {
    reportFailure(error)
    return Notifications.BackgroundNotificationTaskResult.Failed
  }
})
