import React from 'react'

import BellIcon from '@common/assets/svg/BellIcon'
import NewsletterIcon from '@common/assets/svg/NewsletterIcon'
import TransactionsIcon from '@common/assets/svg/TransactionsIcon'
import BottomSheet from '@common/components/BottomSheet'
import ModalHeader from '@common/components/BottomSheet/ModalHeader'
import Button from '@common/components/Button'
import SheetHeroIcon from '@common/components/SheetHeroIcon'
import { useTranslation } from '@common/config/localization'
import spacings from '@common/styles/spacings'

import NotificationInfoRow from '../NotificationInfoRow'

interface Props {
  sheetRef: React.RefObject<any>
  closeBottomSheet: () => void
  onAllow: () => void
  /** Blocked in the phone's settings, so the button opens them instead of the system prompt */
  isBlocked: boolean
}

/**
 * Explains notifications before the system prompt, because iOS shows that prompt only
 * once and people say yes more often when they know why they are asked. Its text is also the
 * consent to news and offers, which promotional pushes need (App Store Review Guideline 4.5.4),
 * so notifications are turned on only through it.
 */
const NotificationPermissionSheet = ({ sheetRef, closeBottomSheet, onAllow, isBlocked }: Props) => {
  const { t } = useTranslation()

  return (
    <BottomSheet
      id="notification-permission"
      sheetRef={sheetRef}
      closeBottomSheet={closeBottomSheet}
    >
      <ModalHeader handleClose={closeBottomSheet} title={t('Turn on notifications')} />
      <SheetHeroIcon Icon={BellIcon} />
      <NotificationInfoRow
        Icon={TransactionsIcon}
        title={t('Your transactions')}
        description={t('When one goes through or fails, even while the app is closed.')}
      />
      <NotificationInfoRow
        Icon={NewsletterIcon}
        title={t('News and offers')}
        description={t(
          'New versions, rewards and new features. You can turn off each kind in Settings.'
        )}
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
