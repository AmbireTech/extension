import React, { useCallback } from 'react'
import { Linking } from 'react-native'
import { useMMKVBoolean } from 'react-native-mmkv'

import BellIcon from '@common/assets/svg/BellIcon'
import Banner from '@common/components/Banner'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import { captureException } from '@common/config/analytics/CrashAnalytics'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import useToast from '@common/hooks/useToast'
import spacings from '@common/styles/spacings'
import NotificationPermissionSheet from '@mobile/modules/notifications/components/NotificationPermissionSheet'
import { IS_NOTIFICATIONS_BANNER_DISMISSED_STORAGE_KEY } from '@mobile/modules/notifications/constants'
import useNotificationPermission from '@mobile/modules/notifications/hooks/useNotificationPermission'
import notificationsStorage from '@mobile/modules/notifications/services/notificationsStorage'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const selectIsEnabled = (state: AllControllersMappingType['NotificationsController']) =>
  state.settings.isEnabled

/**
 * Offers to turn on notifications, which are off until the user turns them on. Shown until
 * they are on or the user closes it. Turning them on forgets the close, so the banner comes
 * back if they are turned off again. Its button opens NotificationPermissionSheet, which also
 * asks for news and offers, then shows the system prompt, or opens the phone's settings once
 * the system won't ask again.
 */
const NotificationsBanner = () => {
  const { t } = useTranslation()
  const { addToast } = useToast()
  const { state: isEnabled, dispatch } = useController('NotificationsController', selectIsEnabled)
  const { permission, request } = useNotificationPermission()
  const { ref: sheetRef, open: openSheet, close: closeSheet } = useSheetRef()
  const [isDismissed, setIsDismissed] = useMMKVBoolean(
    IS_NOTIFICATIONS_BANNER_DISMISSED_STORAGE_KEY,
    notificationsStorage
  )

  const enable = useCallback(
    () => dispatch({ type: 'method', params: { method: 'setEnabled', args: [true] } }),
    [dispatch]
  )

  // The banner disappears once they are on, so it says what happened
  const enableAndConfirm = useCallback(() => {
    enable()
    addToast(t('Notifications are on'), { type: 'success' })
  }, [enable, addToast, t])

  const askForPermission = useCallback(async () => {
    try {
      const nextPermission = await request()
      if (nextPermission === 'granted') enableAndConfirm()
    } catch (error) {
      console.error('Notifications: asking for the permission failed', error)
      captureException(error)
      addToast(t("Couldn't turn on notifications. Please try again."), { type: 'error' })
    }
  }, [request, enableAndConfirm, addToast, t])

  const openPhoneSettings = useCallback(async () => {
    // Turned on here, so it works once they allow it there
    enable()
    try {
      await Linking.openSettings()
    } catch (error) {
      console.error('Notifications: opening the phone settings failed', error)
      captureException(error)
      addToast(
        t("Couldn't open your phone's settings. Open them and allow notifications for Ambire."),
        { type: 'error' }
      )
    }
  }, [enable, addToast, t])

  const handleAllow = useCallback(async () => {
    closeSheet()
    // Allowed already (Android before 13 allows it on install), so only the app's switch is off
    if (permission === 'granted') {
      enableAndConfirm()
      return
    }
    // The system asks only once on iOS (twice on Android), after that only its settings can allow it
    if (permission === 'denied') {
      await openPhoneSettings()
      return
    }
    await askForPermission()
  }, [closeSheet, permission, enableAndConfirm, openPhoneSettings, askForPermission])

  const handleDismiss = useCallback(() => setIsDismissed(true), [setIsDismissed])

  const isOn = isEnabled && permission === 'granted'
  // Null while the permission is read, so the banner doesn't flash in meanwhile
  const isVisible = permission !== null && !isOn && !isDismissed

  if (!isVisible) return null

  return (
    <>
      <Banner
        type="info"
        isAccent
        CustomIcon={BellIcon}
        title={t('Notifications are off')}
        // One line, as the dashboard lets a short page scroll as far as its banners are tall
        singleRow
        buttonText={t('Turn on')}
        onPress={openSheet}
        onCloseIconPress={handleDismiss}
        // The same as the top padding, so the single row sits in the middle
        style={spacings.pbTy}
      />
      <NotificationPermissionSheet
        sheetRef={sheetRef}
        closeBottomSheet={closeSheet}
        onAllow={handleAllow}
        isBlocked={permission === 'denied'}
      />
    </>
  )
}

export default React.memo(NotificationsBanner)
