import React, { useCallback } from 'react'
import { Linking, StyleSheet, View } from 'react-native'

import LockIcon from '@common/assets/svg/LockIcon'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import LiveActivitiesOffNotice from '@common/components/LiveActivitiesOffNotice'
import Text from '@common/components/Text'
import { captureException } from '@common/config/analytics/CrashAnalytics'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import useTheme from '@common/hooks/useTheme'
import useToast from '@common/hooks/useToast'
import spacings, { SPACING_SM } from '@common/styles/spacings'
import { BORDER_RADIUS_CARD, getConcentricRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import {
  MobileLayoutContainer,
  MobileLayoutWrapperMainContent
} from '@mobile/components/MobileLayoutWrapper'

import NotificationPermissionSheet from '../../components/NotificationPermissionSheet'
import NotificationToggleOption from '../../components/NotificationToggleOption'
import StopAmbireServersSheet from '../../components/StopAmbireServersSheet'
import useAreLiveActivitiesTurnedOff from '../../hooks/useAreLiveActivitiesTurnedOff'
import useNotificationPermission from '../../hooks/useNotificationPermission'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'
import type { NotificationCategory } from '../../constants'

const selectSettings = (state: AllControllersMappingType['NotificationsController']) =>
  state.settings

const DOT_SIZE = 4

const styles = StyleSheet.create({
  dot: { width: DOT_SIZE, height: DOT_SIZE, borderRadius: DOT_SIZE / 2 },
  // At the bottom of the toggle's card, 12 above its edge
  neverShared: { borderRadius: getConcentricRadius(BORDER_RADIUS_CARD, SPACING_SM) }
})

const SharedDetail = ({ text }: { text: string }) => {
  const { theme } = useTheme()

  return (
    <View style={[flexbox.directionRow, flexbox.alignCenter, spacings.mtTy]}>
      <View style={[styles.dot, spacings.mrSm, { backgroundColor: theme.secondaryText }]} />
      <Text fontSize={14} appearance="secondaryText" style={flexbox.flex1}>
        {text}
      </Text>
    </View>
  )
}

// What never leaves the phone, set apart so it isn't read as one more shared detail
const NeverSharedNotice = ({ text }: { text: string }) => {
  const { theme } = useTheme()

  return (
    <View
      style={[
        styles.neverShared,
        flexbox.directionRow,
        flexbox.alignCenter,
        // 12 all round, as it sits 12 in from the card's corners
        { padding: SPACING_SM },
        spacings.mtSm,
        { backgroundColor: theme.secondaryBackground }
      ]}
    >
      <LockIcon width={20} height={20} color={theme.primaryText} />
      <Text fontSize={14} weight="semiBold" style={[spacings.mlSm, flexbox.flex1]}>
        {text}
      </Text>
    </View>
  )
}

const NotificationsSettingsScreen = () => {
  const { t } = useTranslation()
  const { addToast } = useToast()
  const { state: settings, dispatch } = useController('NotificationsController', selectSettings)
  const { permission, request } = useNotificationPermission()
  const { ref: sheetRef, open: openSheet, close: closeSheet } = useSheetRef()
  const {
    ref: stopServersSheetRef,
    open: openStopServersSheet,
    close: closeStopServersSheet
  } = useSheetRef()
  const areLiveActivitiesTurnedOff = useAreLiveActivitiesTurnedOff()

  const isOn = settings.isEnabled && permission === 'granted'

  const setEnabled = useCallback(
    (isEnabled: boolean) =>
      dispatch({ type: 'method', params: { method: 'setEnabled', args: [isEnabled] } }),
    [dispatch]
  )

  const handleMasterToggle = useCallback(() => {
    if (isOn) {
      setEnabled(false)
      return
    }
    // Even when the system allows them already, as the sheet asks for news and offers too
    openSheet()
  }, [isOn, setEnabled, openSheet])

  const handleAllow = useCallback(async () => {
    closeSheet()
    if (permission === 'granted') {
      setEnabled(true)
      return
    }
    if (permission === 'denied') {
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
      return
    }

    try {
      const nextPermission = await request()
      if (nextPermission === 'granted') setEnabled(true)
    } catch (error) {
      console.error('Notifications: asking for the permission failed', error)
      captureException(error)
      addToast(t("Couldn't turn on notifications. Please try again."), { type: 'error' })
    }
  }, [closeSheet, permission, request, setEnabled, addToast, t])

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

  const toggleMarketing = useCallback(() => toggleCategory('marketing'), [toggleCategory])
  const toggleTransactions = useCallback(() => toggleCategory('transactions'), [toggleCategory])
  const toggleBridges = useCallback(() => toggleCategory('bridges'), [toggleCategory])
  const toggleSafe = useCallback(() => toggleCategory('safe'), [toggleCategory])

  const setUseAmbireServers = useCallback(
    (useAmbireServers: boolean) =>
      dispatch({
        type: 'method',
        params: { method: 'setUseAmbireServers', args: [useAmbireServers] }
      }),
    [dispatch]
  )

  // Turning them off first says what stops working
  const toggleAmbireServers = useCallback(() => {
    if (settings.useAmbireServers) {
      openStopServersSheet()
      return
    }
    setUseAmbireServers(true)
  }, [settings.useAmbireServers, openStopServersSheet, setUseAmbireServers])

  const stopUsingAmbireServers = useCallback(() => {
    closeStopServersSheet()
    setUseAmbireServers(false)
  }, [closeStopServersSheet, setUseAmbireServers])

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
              style={[areLiveActivitiesTurnedOff ? spacings.mt : spacings.mtLg, spacings.mbSm]}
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
              title={t('News and offers')}
              description={t('New versions, rewards, new features, votes and surveys from Ambire.')}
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
              description={t('For news and offers, and Safe signatures right away.')}
              isOn={settings.useAmbireServers}
              onToggle={toggleAmbireServers}
            >
              {settings.useAmbireServers && (
                <>
                  <Text fontSize={14} weight="semiBold">
                    {t('What Ambire gets')}
                  </Text>
                  <SharedDetail text={t('A code to reach this phone')} />
                  <SharedDetail text={t('Your phone type, app version and language')} />
                  <SharedDetail
                    text={t(
                      'The Safes you sign for, stored encrypted, while Safe signatures is on'
                    )}
                  />
                  <NeverSharedNotice text={t('Never your other accounts or your balances')} />
                </>
              )}
            </NotificationToggleOption>
          </>
        )}
      </MobileLayoutWrapperMainContent>
      <NotificationPermissionSheet
        sheetRef={sheetRef}
        closeBottomSheet={closeSheet}
        onAllow={handleAllow}
        isBlocked={permission === 'denied'}
      />
      <StopAmbireServersSheet
        sheetRef={stopServersSheetRef}
        closeBottomSheet={closeStopServersSheet}
        onConfirm={stopUsingAmbireServers}
      />
    </MobileLayoutContainer>
  )
}

export default React.memo(NotificationsSettingsScreen)
