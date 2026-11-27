import * as BackgroundTask from 'expo-background-task'
import * as Notifications from 'expo-notifications'
import * as TaskManager from 'expo-task-manager'

import type { NotificationSettings } from '../constants'

/** Run by the system on its own schedule: every 15 minutes at best on Android, rarer on iOS */
export const BACKGROUND_CHECK_TASK = 'ambire-notifications-background-check'
/** Run when an empty wake-up push from the relayer arrives */
export const WAKE_UP_PUSH_TASK = 'ambire-notifications-wake-up-push'

// The system's minimum on both platforms
const BACKGROUND_CHECK_INTERVAL_MINUTES = 15

const shouldCheckInBackground = ({ isEnabled, categories }: NotificationSettings) =>
  isEnabled && (categories.transactions || categories.bridges || categories.safe)

/**
 * Registers the background checks while the user wants notifications about their own
 * transactions, swaps, bridges or Safes, and removes them otherwise. Safe to call on every
 * settings change.
 */
export const syncBackgroundChecks = async (settings: NotificationSettings) => {
  const shouldRun = shouldCheckInBackground(settings)
  const [isCheckRegistered, isWakeUpRegistered] = await Promise.all([
    TaskManager.isTaskRegisteredAsync(BACKGROUND_CHECK_TASK),
    TaskManager.isTaskRegisteredAsync(WAKE_UP_PUSH_TASK)
  ])

  if (shouldRun && !isCheckRegistered)
    await BackgroundTask.registerTaskAsync(BACKGROUND_CHECK_TASK, {
      minimumInterval: BACKGROUND_CHECK_INTERVAL_MINUTES
    })
  if (!shouldRun && isCheckRegistered)
    await BackgroundTask.unregisterTaskAsync(BACKGROUND_CHECK_TASK)

  if (shouldRun && !isWakeUpRegistered) await Notifications.registerTaskAsync(WAKE_UP_PUSH_TASK)
  if (!shouldRun && isWakeUpRegistered) await Notifications.unregisterTaskAsync(WAKE_UP_PUSH_TASK)
}
