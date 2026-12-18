import React from 'react'

import ClockIcon from '@common/assets/svg/ClockIcon'
import NewsletterIcon from '@common/assets/svg/NewsletterIcon'
import SignedMessageIcon from '@common/assets/svg/SignedMessageIcon'
import SwapAndBridgeIcon from '@common/assets/svg/SwapAndBridgeIcon'
import BottomSheet from '@common/components/BottomSheet'
import ModalHeader from '@common/components/BottomSheet/ModalHeader'
import Button from '@common/components/Button'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import { isiOS } from '@common/config/env'
import spacings from '@common/styles/spacings'

import NotificationInfoRow from '../NotificationInfoRow'

interface Props {
  sheetRef: React.RefObject<any>
  closeBottomSheet: () => void
  onConfirm: () => void
}

/**
 * Says what stops working before "Use Ambire servers" is turned off. Android keeps following
 * a running transaction or bridge on its own, so the last two rows are for iOS only.
 */
const StopAmbireServersSheet = ({ sheetRef, closeBottomSheet, onConfirm }: Props) => {
  const { t } = useTranslation()

  return (
    <BottomSheet id="stop-ambire-servers" sheetRef={sheetRef} closeBottomSheet={closeBottomSheet}>
      <ModalHeader handleClose={closeBottomSheet} title={t('Stop using Ambire servers?')} />
      <Text fontSize={16} appearance="secondaryText" style={spacings.mbLg}>
        {t('Ambire will no longer be able to reach this phone. Here is what changes:')}
      </Text>
      <NotificationInfoRow
        Icon={NewsletterIcon}
        title={t('No news and offers')}
        description={t('You will stop getting them.')}
      />
      <NotificationInfoRow
        Icon={SignedMessageIcon}
        title={t('Later Safe signatures')}
        description={t('Requests can come up to 30 minutes late, or when you open the app.')}
      />
      {isiOS && (
        <>
          <NotificationInfoRow
            Icon={ClockIcon}
            title={t('Later results')}
            description={t(
              'Your phone checks less often while the app is closed, so results can come later.'
            )}
          />
          <NotificationInfoRow
            Icon={SwapAndBridgeIcon}
            title={t('Bridges on the Lock Screen')}
            description={t('The card stops updating until you open the app.')}
          />
        </>
      )}
      <Button
        type="dangerFilled"
        text={t('Stop using Ambire servers')}
        onPress={onConfirm}
        style={spacings.mtTy}
        hasBottomSpacing={false}
      />
    </BottomSheet>
  )
}

export default React.memo(StopAmbireServersSheet)
