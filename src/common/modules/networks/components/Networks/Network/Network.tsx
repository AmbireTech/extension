import React, { FC, useCallback } from 'react'
import { View } from 'react-native'

import { canPriceNetwork } from '@ambire-common/libs/tokenPrices/canPriceNetwork'
import formatDecimals from '@ambire-common/utils/formatDecimals/formatDecimals'
import KebabMenuIcon from '@common/assets/svg/KebabMenuIcon'
import OpenIcon from '@common/assets/svg/OpenIcon'
import { createGlobalTooltipDataSet } from '@common/components/GlobalTooltip'
import IconButton from '@common/components/IconButton'
import NetworkIcon from '@common/components/NetworkIcon'
import Text from '@common/components/Text'
import { isMobile, isWeb } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import { AnimatedPressable, DURATIONS, useCustomHover } from '@common/hooks/useHover'
import useTheme from '@common/hooks/useTheme'
import { NO_BLOCK_EXPLORER_AVAILABLE_TOOLTIP } from '@common/modules/networks/components/NetworkBottomSheet'
import useNetworksBalances from '@common/modules/networks/hooks/useNetworksBalances'
import getStyles from '@common/modules/networks/styles'
import { selectIsTokenPricesEnabled } from '@common/selectors/featureFlags'
import spacings from '@common/styles/spacings'
import { hexToRgba } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

interface Props {
  chainId: bigint | string
  openBlockExplorer: (url?: string) => void
  openSettingsBottomSheet: (chainId: bigint | string) => void
  onPress: (chainId: bigint | string) => void
}

const selectNetworks = (state: AllControllersMappingType['NetworksController']) => state.networks

const Network: FC<Props> = ({ chainId, openBlockExplorer, openSettingsBottomSheet, onPress }) => {
  const { theme, styles } = useTheme(getStyles)
  const { t } = useTranslation()
  const [bindAnim, animStyle, isHovered, triggerHovered] = useCustomHover({
    property: 'backgroundColor',
    values: {
      from: hexToRgba(theme.secondaryBackground, 0),
      to: theme.secondaryBackground
    }
  })
  const { state: networks } = useController('NetworksController', selectNetworks)
  const { state: isTokenPricesEnabled } = useController(
    'FeatureFlagsController',
    selectIsTokenPricesEnabled
  )
  const {
    state: { dashboardNetworkFilter }
  } = useController('SelectedAccountController')
  const { balancePerNetwork, isPrivacyPoolsAccount } = useNetworksBalances()

  const isInternalNetwork = chainId === 'rewards' || chainId === 'gasTank'
  // Doesn't have to be binded
  const [, explorerIconAnimStyle] = useCustomHover({
    property: 'opacity',
    values: { from: 0, to: 1 },
    duration: DURATIONS.REGULAR
  })

  const networkData = networks.find((n) => n.chainId.toString() === chainId)
  const isBlockExplorerMissing = !networkData?.explorerUrl
  const tooltipBlockExplorerMissingId = `tooltip-for-block-explorer-missing-${chainId}`
  const handleOpenBlockExplorer = useCallback(async () => {
    if (isBlockExplorerMissing) return

    await openBlockExplorer(networkData?.explorerUrl)
  }, [networkData, openBlockExplorer, isBlockExplorerMissing])

  const networkBalance = balancePerNetwork[chainId.toString()] || 0
  // Unknown, rather than zero, when the network's tokens can't get a price from the source the
  // user picked (e.g. World Chain). A balance that's there anyway (e.g. a DeFi position that
  // comes with its value) is still shown.
  const isBalanceUnknown =
    !networkBalance && !!networkData && !canPriceNetwork(networkData, isTokenPricesEnabled)
  let networkName = networkData?.name

  if (chainId === 'rewards') {
    networkName = 'Ambire Rewards'
  } else if (chainId === 'gasTank') {
    networkName = 'Gas Tank'
  }

  // The row turns grey on hover, which only the web has
  const rowButtonSurface = isWeb ? 'changing' : 'white'

  const handleOnPress = useCallback(() => {
    onPress(chainId)
  }, [chainId, onPress])

  return (
    <AnimatedPressable
      key={chainId.toString()}
      onPress={handleOnPress}
      style={[
        styles.network,
        isInternalNetwork ? styles.noKebabNetwork : {},
        animStyle,
        dashboardNetworkFilter === chainId && styles.highlightedNetwork
      ]}
      {...bindAnim}
    >
      <View style={[flexbox.alignCenter, flexbox.directionRow]}>
        <NetworkIcon size={28} id={chainId.toString()} />
        <Text
          style={spacings.mlTy}
          appearance={dashboardNetworkFilter === chainId ? 'primaryText' : 'secondaryText'}
          weight="medium"
        >
          {networkName}
        </Text>
        {/* A Privacy Pools account has no address to show in an explorer */}
        {!isPrivacyPoolsAccount && (
          // A bare icon next to the name, as a circle around it looks out of place there.
          // Shown on hover and on the selected network only
          <AnimatedPressable
            // Bind the parent animation so its hover state doesn't get lost
            // when hovering over the explorer icon
            onHoverIn={triggerHovered}
            onPress={handleOpenBlockExplorer}
            dataSet={createGlobalTooltipDataSet({
              id: tooltipBlockExplorerMissingId,
              content: NO_BLOCK_EXPLORER_AVAILABLE_TOOLTIP,
              hidden: !isBlockExplorerMissing
            })}
            style={[
              spacings.mlSm,
              explorerIconAnimStyle,
              (dashboardNetworkFilter === chainId || isHovered) &&
                !isInternalNetwork && { opacity: 1 }
            ]}
          >
            {({ hovered }: any) => (
              // 20 draws the redrawn icon as big as the old one at 24
              <OpenIcon
                width={20}
                height={20}
                color={hovered ? theme.primaryText : theme.iconPrimary}
                style={isBlockExplorerMissing && { opacity: 0.4 }}
              />
            )}
          </AnimatedPressable>
        )}
      </View>
      <View style={[flexbox.alignCenter, flexbox.directionRow]}>
        <Text
          weight="medium"
          appearance={dashboardNetworkFilter === chainId ? 'primaryText' : 'secondaryText'}
        >
          {isBalanceUnknown ? '$-' : formatDecimals(networkBalance, 'value')}
        </Text>
        {!isInternalNetwork && !isMobile && (
          <IconButton
            surface={rowButtonSurface}
            onHoverIn={triggerHovered}
            onPress={() => openSettingsBottomSheet(chainId)}
            accessibilityLabel={t('Network settings')}
            style={spacings.mlTy}
            icon={<KebabMenuIcon width={20} height={20} color={theme.secondaryText} />}
          />
        )}
      </View>
    </AnimatedPressable>
  )
}

export default React.memo(Network)
