import React, { useCallback } from 'react'
import { Linking } from 'react-native'

import Alert from '@common/components/Alert'
import { captureException } from '@common/config/analytics/CrashAnalytics'
import { useTranslation } from '@common/config/localization'
import useToast from '@common/hooks/useToast'
import useAreLiveActivitiesTurnedOff from '@mobile/modules/notifications/hooks/useAreLiveActivitiesTurnedOff'

import type { LiveActivitiesOffNoticeProps } from './LiveActivitiesOffNotice'

/**
 * Tells the user that a bridge can't be followed on the Lock Screen because Live Activities
 * are turned off for Ambire, and opens the iOS settings where they are turned back on.
 * Displays nothing when they are on, or when the user turned off bridge notifications in the
 * app, because then the app doesn't show the bridge on the Lock Screen anyway.
 */
const LiveActivitiesOffNotice = ({ style }: LiveActivitiesOffNoticeProps) => {
  const { t } = useTranslation()
  const { addToast } = useToast()
  const areLiveActivitiesTurnedOff = useAreLiveActivitiesTurnedOff()

  const openSettings = useCallback(async () => {
    try {
      await Linking.openSettings()
    } catch (error) {
      console.error('Notifications: opening the settings for Live Activities failed', error)
      captureException(error)
      addToast(
        t("Couldn't open your phone's settings. Open them and turn on Live Activities for Ambire."),
        { type: 'error' }
      )
    }
  }, [addToast, t])

  if (!areLiveActivitiesTurnedOff) return null

  return (
    <Alert
      type="info"
      size="sm"
      style={style}
      title={t('Live Activities are off')}
      text={t('Turn them on in Settings → Ambire → Live Activities.')}
      buttonProps={{ text: t('Open settings'), onPress: openSettings }}
    />
  )
}

export default React.memo(LiveActivitiesOffNotice)
