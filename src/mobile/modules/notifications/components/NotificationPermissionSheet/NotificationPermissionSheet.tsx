import React from 'react'

import BottomSheet from '@common/components/BottomSheet'
import ModalHeader from '@common/components/BottomSheet/ModalHeader'
import Button from '@common/components/Button'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import spacings from '@common/styles/spacings'

interface Props {
  sheetRef: React.RefObject<any>
  closeBottomSheet: () => void
  onAllow: () => void
}

/**
 * Explains notifications before the system prompt, because iOS shows that prompt only
 * once and people say yes more often when they know why they are asked.
 */
const NotificationPermissionSheet = ({ sheetRef, closeBottomSheet, onAllow }: Props) => {
  const { t } = useTranslation()

  return (
    <BottomSheet
      id="notification-permission"
      sheetRef={sheetRef}
      closeBottomSheet={closeBottomSheet}
    >
      <ModalHeader handleClose={closeBottomSheet} title={t('Turn on notifications')} />
      <Text fontSize={16} appearance="secondaryText" style={spacings.mbLg}>
        {t(
          'Ambire can tell you when a transaction goes through, or when there is news, even while the app is closed. Your accounts and balances stay on your phone.'
        )}
      </Text>
      <Button type="primary" text={t('Allow notifications')} onPress={onAllow} />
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
