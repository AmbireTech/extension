import React from 'react'
import { View } from 'react-native'

import AccountsIcon from '@common/assets/svg/AccountsIcon'
import AmbireLogoSquare from '@common/assets/svg/AmbireLogoSquare'
import NetworksIcon from '@common/assets/svg/NetworksIcon'
import SearchIcon from '@common/assets/svg/SearchIcon'
import SidebarSecurityIcon from '@common/assets/svg/SidebarSecurityIcon'
import SwapAndBridgeIcon from '@common/assets/svg/SwapAndBridgeIcon'
import UnstakeIcon from '@common/assets/svg/UnstakeIcon'
import ValueIcon from '@common/assets/svg/ValueIcon'
import ExpandableCard from '@common/components/ExpandableCard'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import OptOutControlOption from '@common/modules/settings/components/PrivacyOptOuts/OptOutControlOption'
import SettingsSearchHighlight from '@common/modules/settings/components/SettingsSearchHighlight'
import useSettingsSearchTarget from '@common/modules/settings/hooks/useSettingsSearchTarget'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import { SETTINGS_ITEMS } from '@common/modules/settings/constants/settingsItems'

const AmbireApiOptions = () => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { targetRef, isHighlighted, endHighlight } = useSettingsSearchTarget('ambireApi')

  return (
    <ExpandableCard
      isInitiallyExpanded
      arrowPosition="right"
      style={spacings.mbTy}
      content={
        <View
          ref={targetRef}
          style={[flexbox.directionRow, flexbox.alignCenter, spacings.pvMi, spacings.phTy]}
        >
          <View style={spacings.mrTy}>
            <AmbireLogoSquare width={24} height={24} />
          </View>
          <Text fontSize={16} weight="medium">
            {t(SETTINGS_ITEMS.ambireApi.title)}
          </Text>
          {isHighlighted && <SettingsSearchHighlight onEnd={endHighlight} />}
        </View>
      }
      expandedContent={
        <View style={[spacings.plTy, spacings.pbTy]}>
          <OptOutControlOption
            settingsItemId="networkConfig"
            title={t(SETTINGS_ITEMS.networkConfig.title)}
            description={t(SETTINGS_ITEMS.networkConfig.description)}
            icon={<NetworksIcon width={24} height={24} />}
            flag="networkConfig"
          />
          <OptOutControlOption
            settingsItemId="tokenAndDefiAutoDiscovery"
            title={t(SETTINGS_ITEMS.tokenAndDefiAutoDiscovery.title)}
            description={t(SETTINGS_ITEMS.tokenAndDefiAutoDiscovery.description)}
            icon={<SearchIcon width={24} height={24} />}
            flag="tokenAndDefiAutoDiscovery"
          />
          <OptOutControlOption
            settingsItemId="tokenPrices"
            title={t(SETTINGS_ITEMS.tokenPrices.title)}
            description={t(SETTINGS_ITEMS.tokenPrices.description)}
            icon={<ValueIcon width={24} height={24} color={theme.iconPrimary} />}
            flag="tokenPrices"
          />
          <OptOutControlOption
            settingsItemId="apiForFunctionSelectors"
            title={t(SETTINGS_ITEMS.apiForFunctionSelectors.title)}
            description={t(SETTINGS_ITEMS.apiForFunctionSelectors.description)}
            icon={<SearchIcon width={24} height={24} />}
            flag="apiForFunctionSelectors"
          />
          <OptOutControlOption
            settingsItemId="ambireSmartAccounts"
            title={t(SETTINGS_ITEMS.ambireSmartAccounts.title)}
            description={t(SETTINGS_ITEMS.ambireSmartAccounts.description)}
            icon={<AccountsIcon width={24} height={24} color={theme.iconPrimary} />}
            flag="ambireSmartAccounts"
          />
          <OptOutControlOption
            settingsItemId="scamAndPhishingChecker"
            title={t(SETTINGS_ITEMS.scamAndPhishingChecker.title)}
            description={t(SETTINGS_ITEMS.scamAndPhishingChecker.description)}
            icon={<SidebarSecurityIcon width={24} height={24} color={theme.iconPrimary} />}
            flag="scamAndPhishingChecker"
          />
          <OptOutControlOption
            settingsItemId="swapAndBridgeTokenInfo"
            title={t(SETTINGS_ITEMS.swapAndBridgeTokenInfo.title)}
            description={t(SETTINGS_ITEMS.swapAndBridgeTokenInfo.description)}
            icon={<SwapAndBridgeIcon width={24} height={24} color={theme.iconPrimary} />}
            flag="swapAndBridgeTokenInfo"
          />
          <OptOutControlOption
            settingsItemId="walletStakingWithdrawalsLookup"
            title={t(SETTINGS_ITEMS.walletStakingWithdrawalsLookup.title)}
            description={t(SETTINGS_ITEMS.walletStakingWithdrawalsLookup.description)}
            icon={<UnstakeIcon width={24} height={24} color={theme.iconPrimary} />}
            flag="walletStakingWithdrawalsLookup"
          />
        </View>
      }
    />
  )
}

export default React.memo(AmbireApiOptions)
