import React from 'react'
import { View } from 'react-native'

import Text from '@common/components/Text'
import { isWeb } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import PrivacyItemIconTile from '@common/modules/privacy-setup/components/PrivacyItemIconTile'
import { SwapProviderSettings } from '@common/modules/swap-and-bridge/components/ProviderSettingsBottomSheet'
import SettingsSearchHighlight from '@common/modules/settings/components/SettingsSearchHighlight'
import useSettingsSearchTarget from '@common/modules/settings/hooks/useSettingsSearchTarget'
import spacings from '@common/styles/spacings'
import { BORDER_RADIUS_CARD } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import { SETTINGS_ITEMS } from '@common/modules/settings/constants/settingsItems'

const SwapProviderControlOption = () => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { targetRef, isHighlighted, endHighlight } = useSettingsSearchTarget('swapProvider')

  return (
    <View
      ref={targetRef}
      style={[
        spacings.mbTy,
        spacings.ph,
        spacings.pvSm,
        { borderRadius: BORDER_RADIUS_CARD, backgroundColor: theme.secondaryBackground }
      ]}
    >
      <View style={[flexbox.directionRow, flexbox.alignCenter, spacings.mbTy]}>
        {isWeb && <PrivacyItemIconTile type="swap" />}
        <Text fontSize={14} weight="medium" style={isWeb && spacings.mlTy}>
          {t(SETTINGS_ITEMS.swapProvider.title)}
        </Text>
      </View>
      <SwapProviderSettings />
      {isHighlighted && <SettingsSearchHighlight onEnd={endHighlight} />}
    </View>
  )
}

export default React.memo(SwapProviderControlOption)
