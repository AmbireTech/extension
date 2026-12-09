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

const HAS_SAFES_TO_CHECK_KEY = 'hasSafesToCheck'

/**
 * Whether the user has a Safe with an imported owner and wants to hear about it. Unlike
 * pending activity, new things to sign can come at any time, so every wake-up checks them.
 */
export const hasSafesToCheck = () =>
  notificationsStorage.getBoolean(HAS_SAFES_TO_CHECK_KEY) ?? false

export const setHasSafesToCheck = (hasSafes: boolean) => {
  if (hasSafes) notificationsStorage.set(HAS_SAFES_TO_CHECK_KEY, true)
  else notificationsStorage.remove(HAS_SAFES_TO_CHECK_KEY)
}
