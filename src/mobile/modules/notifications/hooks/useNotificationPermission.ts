import { useCallback, useEffect, useState } from 'react'
import { AppState } from 'react-native'

import { captureException } from '@common/config/analytics/CrashAnalytics'

import {
  getNotificationPermission,
  NotificationPermission,
  requestNotificationPermission
} from '../services/nativeNotifications'

/**
 * The system permission for notifications. Read again whenever the app comes back to the
 * foreground, because the user may have changed it in the system settings meanwhile.
 * Null until it is known.
 */
const useNotificationPermission = () => {
  const [permission, setPermission] = useState<NotificationPermission | null>(null)

  const refresh = useCallback(() => {
    getNotificationPermission()
      .then(setPermission)
      .catch((error) => {
        console.error('Notifications: reading the permission failed', error)
        captureException(error)
      })
  }, [])

  useEffect(() => {
    refresh()
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') refresh()
    })

    return () => subscription.remove()
  }, [refresh])

  const request = useCallback(async () => {
    const nextPermission = await requestNotificationPermission()
    setPermission(nextPermission)
    return nextPermission
  }, [])

  return { permission, request }
}

export default useNotificationPermission
