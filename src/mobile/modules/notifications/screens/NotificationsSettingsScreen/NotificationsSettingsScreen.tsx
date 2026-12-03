import React, { useCallback } from 'react'
import { Linking } from 'react-native'

import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import LiveActivitiesOffNotice from '@common/components/LiveActivitiesOffNotice'
import Text from '@common/components/Text'
import { captureException } from '@common/config/analytics/CrashAnalytics'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import useToast from '@common/hooks/useToast'
import spacings from '@common/styles/spacings'
import {
  MobileLayoutContainer,
  MobileLayoutWrapperMainContent
} from '@mobile/components/MobileLayoutWrapper'

import NotificationPermissionSheet from '../../components/NotificationPermissionSheet'
import NotificationToggleOption from '../../components/NotificationToggleOption'
import useAreLiveActivitiesTurnedOff from '../../hooks/useAreLiveActivitiesTurnedOff'
import useNotificationPermission from '../../hooks/useNotificationPermission'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'
import type { NotificationCategory } from '../../constants'

const selectSettings = (state: AllControllersMappingType['NotificationsController']) =>
  state.settings

const NotificationsSettingsScreen = () => {
  const { t } = useTranslation()
  const { addToast } = useToast()
  const { state: settings, dispatch } = useController('NotificationsController', selectSettings)
  const { permission, request } = useNotificationPermission()
  const { ref: sheetRef, open: openSheet, close: closeSheet } = useSheetRef()
  const areLiveActivitiesTurnedOff = useAreLiveActivitiesTurnedOff()

  const isOn = settings.isEnabled && permission === 'granted'

  const setEnabled = useCallback(
    (isEnabled: boolean) =>
      dispatch({ type: 'method', params: { method: 'setEnabled', args: [isEnabled] } }),
    [dispatch]
  )

  const handleMasterToggle = useCallback(async () => {
    if (isOn) {
      setEnabled(false)
      return
    }
    if (permission === 'granted') {
      setEnabled(true)
      return
    }
    if (permission === 'undetermined') {
      openSheet()
      return
    }

    // Blocked in the system settings: turned on here, so it works once they allow it there
    setEnabled(true)
    try {
      await Linking.openSettings()
    } catch (error) {
      captureException(error)
      addToast(
        t("Couldn't open your phone's settings. Open them and allow notifications for Ambire."),
        {
          type: 'error'
        }
      )
    }
  }, [isOn, permission, setEnabled, openSheet, addToast, t])

  const handleAllow = useCallback(async () => {
    closeSheet()
    try {
      const nextPermission = await request()
      if (nextPermission === 'granted') setEnabled(true)
    } catch (error) {
      console.error('Notifications: asking for the permission failed', error)
      captureException(error)
      addToast(t("Couldn't turn on notifications. Please try again."), { type: 'error' })
    }
  }, [closeSheet, request, setEnabled, addToast, t])

  const toggleCategory = useCallback(
    (category: NotificationCategory) =>
      dispatch({
        type: 'method',
        params: {
          method: 'setCategoryEnabled',
          args: [category, !settings.categories[category]]
        }
      }),
    [dispatch, settings.categories]
  )

  const toggleNews = useCallback(() => toggleCategory('news'), [toggleCategory])
  const toggleMarketing = useCallback(() => toggleCategory('marketing'), [toggleCategory])
  const toggleTransactions = useCallback(() => toggleCategory('transactions'), [toggleCategory])
  const toggleBridges = useCallback(() => toggleCategory('bridges'), [toggleCategory])
  const toggleSafe = useCallback(() => toggleCategory('safe'), [toggleCategory])

  const toggleAmbireServers = useCallback(
    () =>
      dispatch({
        type: 'method',
        params: { method: 'setUseAmbireServers', args: [!settings.useAmbireServers] }
      }),
    [dispatch, settings.useAmbireServers]
  )

  const masterDescription =
    permission === 'denied' && settings.isEnabled
      ? t("Notifications are blocked in your phone's settings. Tap the switch to open them.")
      : t('Get notified about your transactions and Ambire news while the app is closed.')

  return (
    <MobileLayoutContainer>
      <MobileLayoutWrapperMainContent withScroll withBackButton title={t('Notifications')}>
        <NotificationToggleOption
          title={t('Notifications')}
          description={masterDescription}
          isOn={isOn}
          onToggle={handleMasterToggle}
        />
        {isOn && (
          <>
            <LiveActivitiesOffNotice />
            <Text
              fontSize={14}
              weight="medium"
              appearance="secondaryText"
              style={[areLiveActivitiesTurnedOff ? spacings.mtMd : spacings.mtLg, spacings.mbSm]}
            >
              {t('Notify me about')}
            </Text>
            <NotificationToggleOption
              title={t('Transactions')}
              description={t(
                'When a transaction you sent goes through, fails or takes longer than usual.'
              )}
              isOn={settings.categories.transactions}
              onToggle={toggleTransactions}
            />
            <NotificationToggleOption
              title={t('Swaps and bridges')}
              description={t('When your tokens arrive, or a swap or bridge fails or is refunded.')}
              isOn={settings.categories.bridges}
              onToggle={toggleBridges}
            />
            <NotificationToggleOption
              title={t('Safe signatures')}
              description={
                settings.useAmbireServers
                  ? t(
                      'Right away when a new transaction or message in one of your Safes needs signing.'
                    )
                  : t(
                      'When a new transaction or message in one of your Safes needs signing. Without Ambire servers, it can take up to 30 minutes, or until you open the app.'
                    )
              }
              isOn={settings.categories.safe}
              onToggle={toggleSafe}
            />
            <NotificationToggleOption
              title={t('App news')}
              description={t('New versions and important notices from Ambire.')}
              isOn={settings.categories.news}
              onToggle={toggleNews}
              disabled={!settings.useAmbireServers}
            />
            <NotificationToggleOption
              title={t('Updates and offers')}
              description={t('Rewards, new features, votes and surveys.')}
              isOn={settings.categories.marketing}
              onToggle={toggleMarketing}
              disabled={!settings.useAmbireServers}
            />
            <Text
              fontSize={14}
              weight="medium"
              appearance="secondaryText"
              style={[spacings.mtLg, spacings.mbSm]}
            >
              {t('Privacy')}
            </Text>
            <NotificationToggleOption
              title={t('Use Ambire servers')}
              description={t(
                'Needed for app news and offers, and for Safe signatures right away. Ambire gets a code to reach this phone, the platform, the app version, the language and the Safes you sign for - never your other accounts or your balances.'
              )}
              isOn={settings.useAmbireServers}
              onToggle={toggleAmbireServers}
            />
          </>
        )}
      </MobileLayoutWrapperMainContent>
      <NotificationPermissionSheet
        sheetRef={sheetRef}
        closeBottomSheet={closeSheet}
        onAllow={handleAllow}
      />
    </MobileLayoutContainer>
  )
}

export default React.memo(NotificationsSettingsScreen)
