import type { FeatureFlagsController } from '@ambire-common/controllers/featureFlags/featureFlags'

import type NotificationsController from '../controllers/NotificationsController'

/**
 * Turns Use Ambire servers off each time max privacy turns on, so the relayer forgets this phone
 * and gets nothing more from it. Only when max privacy turns on: under max privacy the user may
 * still turn the servers back on, as an exception, like any feature. Returns the function that
 * stops it.
 */
export const stopAmbireServersOnMaxPrivacy = ({
  featureFlags,
  notifications
}: {
  featureFlags: Pick<FeatureFlagsController, 'isReady' | 'maxPrivacy' | 'onUpdate'>
  notifications: Pick<NotificationsController, 'settings' | 'setUseAmbireServers'>
}) => {
  // Null until the saved privacy is read, as the max privacy loaded from it is not a change
  let hadMaxPrivacy: boolean | null = featureFlags.isReady ? featureFlags.maxPrivacy : null

  return featureFlags.onUpdate(() => {
    if (!featureFlags.isReady) return

    const { maxPrivacy } = featureFlags
    const hasMaxPrivacyTurnedOn = hadMaxPrivacy === false && maxPrivacy
    hadMaxPrivacy = maxPrivacy
    if (!hasMaxPrivacyTurnedOn || !notifications.settings.useAmbireServers) return

    notifications.setUseAmbireServers(false)
  })
}
