import React from 'react'
import { StyleSheet, View } from 'react-native'

import BellIcon from '@common/assets/svg/BellIcon'
import BottomSheet from '@common/components/BottomSheet'
import ModalHeader from '@common/components/BottomSheet/ModalHeader'
import Button from '@common/components/Button'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import { hexToRgba } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

import NotificationInfoRow from '../NotificationInfoRow'
import { NEWS_ICON, PRIVACY_ICON, TRANSACTIONS_ICON } from '../NotificationInfoRow/rowIcons'

interface Props {
  sheetRef: React.RefObject<any>
  closeBottomSheet: () => void
  onAllow: () => void
  /** Blocked in the phone's settings, so the button opens them instead of the system prompt */
  isBlocked: boolean
}

const HERO_SIZE = 88
const styles = StyleSheet.create({
  hero: {
    width: HERO_SIZE,
    height: HERO_SIZE,
    borderRadius: HERO_SIZE / 2,
    alignSelf: 'center'
  }
})

/**
 * Explains notifications before the system prompt, because iOS shows that prompt only
 * once and people say yes more often when they know why they are asked. Its text is also the
 * consent to news and offers, which promotional pushes need (App Store Review Guideline 4.5.4),
 * so notifications are turned on only through it.
 */
const NotificationPermissionSheet = ({ sheetRef, closeBottomSheet, onAllow, isBlocked }: Props) => {
  const { t } = useTranslation()
  const { theme } = useTheme()

  return (
    <BottomSheet
      id="notification-permission"
      sheetRef={sheetRef}
      closeBottomSheet={closeBottomSheet}
    >
      <ModalHeader handleClose={closeBottomSheet} title={t('Turn on notifications')} />
      <View
        style={[
          styles.hero,
          flexbox.center,
          spacings.mbXl,
          { backgroundColor: hexToRgba(theme.primaryAccent, 0.12) }
        ]}
      >
        <BellIcon width={44} height={44} color={theme.primaryAccent} />
      </View>
      <NotificationInfoRow
        icon={TRANSACTIONS_ICON}
        title={t('Your transactions')}
        description={t('When one goes through or fails, even while the app is closed.')}
      />
      <NotificationInfoRow
        icon={NEWS_ICON}
        title={t('News and offers')}
        description={t(
          'New versions, rewards and new features. You can turn off each kind in Settings.'
        )}
      />
      <NotificationInfoRow
        icon={PRIVACY_ICON}
        title={t('Private by design')}
        description={t('Your accounts and balances stay on your phone.')}
      />
      <Button
        type="primary"
        text={isBlocked ? t('Allow notifications in Settings') : t('Allow notifications')}
        onPress={onAllow}
        style={spacings.mtTy}
      />
      <Button
        type="secondary"
        text={t('Not now')}
        onPress={closeBottomSheet}
        hasBottomSpacing={false}
      />
    </BottomSheet>
  )
}

export default React.memo(NotificationPermissionSheet)
