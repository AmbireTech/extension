import notificationsStorage from './notificationsStorage'

const HAS_PENDING_ACTIVITY_KEY = 'hasPendingActivity'

/**
 * Whether a transaction, a swap or a bridge was still pending when the app was last seen
 * in the background. A background wake-up starts the controllers only when it is set, so a
 * wake-up with nothing to check costs nothing.
 */
export const hasPendingActivity = () =>
  notificationsStorage.getBoolean(HAS_PENDING_ACTIVITY_KEY) ?? false

export const setHasPendingActivity = (hasPending: boolean) => {
  if (hasPending) notificationsStorage.set(HAS_PENDING_ACTIVITY_KEY, true)
  else notificationsStorage.remove(HAS_PENDING_ACTIVITY_KEY)
}
