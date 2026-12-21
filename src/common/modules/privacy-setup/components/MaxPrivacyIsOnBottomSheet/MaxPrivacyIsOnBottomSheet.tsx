import React, { FC, RefObject, useMemo } from 'react'
import { View } from 'react-native'

import CheckCircleFilledIcon from '@common/assets/svg/CheckCircleFilledIcon'
import BottomSheet from '@common/components/BottomSheet'
import ModalHeader from '@common/components/BottomSheet/ModalHeader'
import type { SheetRef } from '@common/components/BottomSheet/useSheetRef'
import Button from '@common/components/Button'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import PrivacyIconCircle from '@common/modules/privacy-setup/components/PrivacyIconCircle'
import { PRIVACY_SHEET_STYLE } from '@common/modules/privacy-setup/constants'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import text from '@common/styles/utils/text'

type Props = {
  sheetRef: RefObject<SheetRef | null>
  closeBottomSheet: () => void
  /** Called once the sheet is closed, whichever way the user closed it */
  onClosed?: () => void
}

/** Confirms that max privacy was turned on, and where to change it later */
const MaxPrivacyIsOnBottomSheet: FC<Props> = ({ sheetRef, closeBottomSheet, onClosed }) => {
  const { t } = useTranslation()

  const headerComponent = useMemo(
    () => <ModalHeader title={t('Max privacy is on')} handleClose={closeBottomSheet} />,
    [closeBottomSheet, t]
  )

  return (
    <BottomSheet
      id="max-privacy-is-on"
      sheetRef={sheetRef}
      closeBottomSheet={closeBottomSheet}
      onClosed={onClosed}
      adjustToContentHeight
      HeaderComponent={headerComponent}
      style={PRIVACY_SHEET_STYLE}
    >
      <View style={[flexbox.alignCenter, spacings.mbLg]}>
        <PrivacyIconCircle>
          <CheckCircleFilledIcon
            width={18}
            height={18}
            style={{ position: 'absolute', right: 0, bottom: 0 }}
          />
        </PrivacyIconCircle>
        <Text fontSize={14} appearance="secondaryText" style={text.center}>
          {t('Only Ethereum and nothing else is on.')}
        </Text>
        <Text fontSize={14} appearance="secondaryText" style={text.center}>
          {t('Change it any time in Settings › Privacy.')}
        </Text>
      </View>
      <Button
        type="primary"
        text={t('Got it')}
        onPress={closeBottomSheet}
        hasBottomSpacing={false}
        testID="max-privacy-got-it-btn"
      />
    </BottomSheet>
  )
}

export default React.memo(MaxPrivacyIsOnBottomSheet)
