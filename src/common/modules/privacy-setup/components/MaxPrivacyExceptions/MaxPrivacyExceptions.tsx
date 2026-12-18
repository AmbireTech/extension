import React, { FC } from 'react'
import { View, ViewStyle } from 'react-native'

import AddIcon from '@common/assets/svg/AddIcon'
import RightArrowIcon from '@common/assets/svg/RightArrowIcon'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import ControlOption from '@common/components/ControlOption'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import AddMaxPrivacyExceptionBottomSheet from '@common/modules/privacy-setup/components/AddMaxPrivacyExceptionBottomSheet'
import PrivacyFlagOptions from '@common/modules/privacy-setup/components/PrivacyFlagOptions'
import { useMaxPrivacyExceptions } from '@common/modules/privacy-setup/hooks/usePrivacyMode'
import SwapProviderControlOption from '@common/modules/settings/components/PrivacyOptOuts/SwapProviderControlOption'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

type Props = {
  style?: ViewStyle
}

// The size and shape of the icon tiles of the other rows
const ADD_ICON_TILE_STYLE = { width: 32, height: 32, borderRadius: 10 }

/**
 * What the user turned back on while max privacy stays on, each with its toggle to turn it off
 * again, and the way to add more
 */
const MaxPrivacyExceptions: FC<Props> = ({ style }) => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const exceptions = useMaxPrivacyExceptions()
  const { ref: addSheetRef, open: openAddSheet, close: closeAddSheet } = useSheetRef()

  return (
    <View style={style}>
      <Text fontSize={12} weight="medium" appearance="secondaryText" style={spacings.mbTy}>
        {exceptions.count ? t('Exceptions you turned on') : t('Exceptions')}
      </Text>
      <PrivacyFlagOptions flags={exceptions.flags} />
      {!!exceptions.swapProviderIds.length && <SwapProviderControlOption />}
      <ControlOption
        title={t('Add an exception')}
        renderIcon={
          <View
            style={[
              flexbox.center,
              ADD_ICON_TILE_STYLE,
              { backgroundColor: theme.primaryBackground }
            ]}
          >
            <AddIcon width={20} height={20} color={theme.primary} />
          </View>
        }
        onPress={openAddSheet}
        testID="max-privacy-add-exception-btn"
      >
        <RightArrowIcon color={theme.iconSecondary} />
      </ControlOption>
      <AddMaxPrivacyExceptionBottomSheet sheetRef={addSheetRef} closeBottomSheet={closeAddSheet} />
    </View>
  )
}

export default React.memo(MaxPrivacyExceptions)
