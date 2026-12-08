import { useCallback } from 'react'

import useController from '@common/hooks/useController'
import type { AllControllersMappingType } from '@common/constants/controllersMapping'

import { requestNotificationPermission } from '../services/nativeNotifications'

const selectPermission = (state: AllControllersMappingType['NotificationsController']) =>
  state.permission

/**
 * The system permission for notifications, as the NotificationsController last read it. It
 * reads it again whenever the app comes back to the foreground, because the user may have
 * changed it in the system settings meanwhile. Null until it is known.
 */
const useNotificationPermission = () => {
  const { state: permission, dispatch } = useController('NotificationsController', selectPermission)

  const request = useCallback(async () => {
    const nextPermission = await requestNotificationPermission()
    dispatch({ type: 'method', params: { method: 'refreshPermission', args: [] } })
    return nextPermission
  }, [dispatch])

  return { permission, request }
}

export default useNotificationPermission
