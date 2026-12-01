import React, { FC, useMemo } from 'react'
import { View } from 'react-native'

import RightArrowIcon from '@common/assets/svg/RightArrowIcon'
import HoverablePressable from '@common/components/HoverablePressable'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import useTheme from '@common/hooks/useTheme'
import NewFeaturesControlOption from '@common/modules/privacy-setup/components/NewFeaturesControlOption'
import { countNetworkConnectionTypes, RpcType } from '@common/modules/privacy-setup/helpers/rpc'
import useRpcTypeLabels from '@common/modules/privacy-setup/hooks/useRpcTypeLabels'
import PrivacyOptOutsList from '@common/modules/settings/components/PrivacyOptOuts/PrivacyOptOutsList'
import spacings from '@common/styles/spacings'
import common from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

// The user's own first, as those are the ones they picked
const RPC_TYPES_IN_SUMMARY: RpcType[] = ['own', 'public', 'ambire']

const selectAllNetworks = (state: AllControllersMappingType['NetworksController']) =>
  state.allNetworks
const selectMaxPrivacy = (state: AllControllersMappingType['FeatureFlagsController']) =>
  state.maxPrivacy

type Props = {
  onNetworkConnectionPress: () => void
}

/** The privacy opt-outs one by one, and the way the wallet connects to each network */
const CustomPrivacyTab: FC<Props> = ({ onNetworkConnectionPress }) => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { state: allNetworks } = useController('NetworksController', selectAllNetworks)
  const { state: maxPrivacy } = useController('FeatureFlagsController', selectMaxPrivacy)

  const rpcTypeLabels = useRpcTypeLabels()

  // Only the enabled networks, as many are off by default and the wallet doesn't connect to them
  const networkConnectionSummary = useMemo(() => {
    const counts = countNetworkConnectionTypes(allNetworks)
    const usedRpcTypes = RPC_TYPES_IN_SUMMARY.filter((type) => counts[type])
    const [onlyRpcType] = usedRpcTypes
    if (usedRpcTypes.length === 1 && onlyRpcType) {
      const count = counts[onlyRpcType]
      return count === 1
        ? t('{{rpc}} on 1 network', { rpc: rpcTypeLabels[onlyRpcType] })
        : t('{{rpc}} on all {{count}} networks', { rpc: rpcTypeLabels[onlyRpcType], count })
    }

    return usedRpcTypes
      .map((type) => t('{{rpc}} on {{count}}', { rpc: rpcTypeLabels[type], count: counts[type] }))
      .join(' · ')
  }, [allNetworks, rpcTypeLabels, t])

  return (
    <View>
      <Text fontSize={12} appearance="secondaryText" style={spacings.mbSm}>
        {maxPrivacy
          ? t('Starts from Max privacy. Turn on what you need.')
          : t("Starts from Default. Turn off what you don't want.")}
      </Text>
      <NewFeaturesControlOption />
      <HoverablePressable
        onPress={onNetworkConnectionPress}
        testID="privacy-network-connection-btn"
        style={[
          flexbox.directionRow,
          flexbox.alignCenter,
          common.borderRadiusPrimary,
          spacings.ph,
          spacings.pvSm,
          spacings.mbTy,
          { backgroundColor: theme.secondaryBackground }
        ]}
      >
        <View style={[flexbox.flex1, spacings.mrTy]}>
          <Text fontSize={14} weight="medium">
            {t('Network connection')}
          </Text>
          <Text fontSize={12} appearance="secondaryText" style={spacings.mtMi}>
            {networkConnectionSummary}
          </Text>
        </View>
        <RightArrowIcon color={theme.iconSecondary} />
      </HoverablePressable>
      <PrivacyOptOutsList />
    </View>
  )
}

export default React.memo(CustomPrivacyTab)
