import React from 'react'
import { View } from 'react-native'

import ExpandableCard from '@common/components/ExpandableCard'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import PrivacyItemIconTile from '@common/modules/privacy-setup/components/PrivacyItemIconTile'
import { getPrivacyOptionIcon } from '@common/modules/privacy-setup/helpers/privacyOptions'
import OptOutControlOption from '@common/modules/settings/components/PrivacyOptOuts/OptOutControlOption'
import SettingsSearchHighlight from '@common/modules/settings/components/SettingsSearchHighlight'
import { SETTINGS_ITEMS } from '@common/modules/settings/constants/settingsItems'
import useSettingsSearchTarget from '@common/modules/settings/hooks/useSettingsSearchTarget'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

// The same padding as the other rows, so the icons and the titles line up
const HEADER_STYLE = { ...spacings.ph, ...spacings.pvSm }

const AmbireApiOptions = () => {
  const { t } = useTranslation()
  const { targetRef, isHighlighted, endHighlight } = useSettingsSearchTarget('ambireApi')

  return (
    <ExpandableCard
      isInitiallyExpanded
      arrowPosition="right"
      style={spacings.mbTy}
      contentStyle={HEADER_STYLE}
      content={
        <View ref={targetRef} style={[flexbox.directionRow, flexbox.alignCenter]}>
          <PrivacyItemIconTile type="ambire" style={spacings.mrTy} />
          <Text fontSize={14} weight="medium">
            {t(SETTINGS_ITEMS.ambireApi.title)}
          </Text>
          {isHighlighted && <SettingsSearchHighlight onEnd={endHighlight} />}
        </View>
      }
      expandedContent={
        <View>
          <OptOutControlOption
            settingsItemId="networkConfig"
            title={t(SETTINGS_ITEMS.networkConfig.title)}
            description={t(SETTINGS_ITEMS.networkConfig.description)}
            icon={<PrivacyItemIconTile type={getPrivacyOptionIcon('networkConfig')} />}
            flag="networkConfig"
          />
          <OptOutControlOption
            settingsItemId="tokenAndDefiAutoDiscovery"
            title={t(SETTINGS_ITEMS.tokenAndDefiAutoDiscovery.title)}
            description={t(SETTINGS_ITEMS.tokenAndDefiAutoDiscovery.description)}
            icon={<PrivacyItemIconTile type={getPrivacyOptionIcon('tokenAndDefiAutoDiscovery')} />}
            flag="tokenAndDefiAutoDiscovery"
          />
          <OptOutControlOption
            settingsItemId="tokenPrices"
            title={t(SETTINGS_ITEMS.tokenPrices.title)}
            description={t(SETTINGS_ITEMS.tokenPrices.description)}
            icon={<PrivacyItemIconTile type={getPrivacyOptionIcon('tokenPrices')} />}
            flag="tokenPrices"
          />
          <OptOutControlOption
            settingsItemId="apiForFunctionSelectors"
            title={t(SETTINGS_ITEMS.apiForFunctionSelectors.title)}
            description={t(SETTINGS_ITEMS.apiForFunctionSelectors.description)}
            icon={<PrivacyItemIconTile type={getPrivacyOptionIcon('apiForFunctionSelectors')} />}
            flag="apiForFunctionSelectors"
          />
          <OptOutControlOption
            settingsItemId="ambireSmartAccounts"
            title={t(SETTINGS_ITEMS.ambireSmartAccounts.title)}
            description={t(SETTINGS_ITEMS.ambireSmartAccounts.description)}
            icon={<PrivacyItemIconTile type={getPrivacyOptionIcon('ambireSmartAccounts')} />}
            flag="ambireSmartAccounts"
          />
          <OptOutControlOption
            settingsItemId="scamAndPhishingChecker"
            title={t(SETTINGS_ITEMS.scamAndPhishingChecker.title)}
            description={t(SETTINGS_ITEMS.scamAndPhishingChecker.description)}
            icon={<PrivacyItemIconTile type={getPrivacyOptionIcon('scamAndPhishingChecker')} />}
            flag="scamAndPhishingChecker"
          />
          <OptOutControlOption
            settingsItemId="swapAndBridgeTokenInfo"
            title={t(SETTINGS_ITEMS.swapAndBridgeTokenInfo.title)}
            description={t(SETTINGS_ITEMS.swapAndBridgeTokenInfo.description)}
            icon={<PrivacyItemIconTile type={getPrivacyOptionIcon('swapAndBridgeTokenInfo')} />}
            flag="swapAndBridgeTokenInfo"
          />
          <OptOutControlOption
            settingsItemId="walletStakingWithdrawalsLookup"
            title={t(SETTINGS_ITEMS.walletStakingWithdrawalsLookup.title)}
            description={t(SETTINGS_ITEMS.walletStakingWithdrawalsLookup.description)}
            icon={
              <PrivacyItemIconTile type={getPrivacyOptionIcon('walletStakingWithdrawalsLookup')} />
            }
            flag="walletStakingWithdrawalsLookup"
            style={spacings.mb0}
          />
        </View>
      }
    />
  )
}

export default React.memo(AmbireApiOptions)
