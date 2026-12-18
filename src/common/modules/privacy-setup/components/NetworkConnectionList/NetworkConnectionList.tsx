import React, { FC, useCallback, useState } from 'react'
import { View } from 'react-native'

import type { Network } from '@ambire-common/interfaces/network'
import ChevronRightIcon from '@common/assets/svg/ChevronRightIcon'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import HoverablePressable from '@common/components/HoverablePressable'
import ItemPanel from '@common/components/ItemPanel'
import NetworkIcon from '@common/components/NetworkIcon'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import useTheme from '@common/hooks/useTheme'
import NetworkRpcBottomSheet from '@common/modules/privacy-setup/components/NetworkRpcBottomSheet'
import { getRpcConnectionLabel } from '@common/modules/privacy-setup/helpers/rpc'
import useRpcTypeLabels from '@common/modules/privacy-setup/hooks/useRpcTypeLabels'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const selectEnabledNetworks = (state: AllControllersMappingType['NetworksController']) =>
  state.networks
const selectDisabledNetworks = (state: AllControllersMappingType['NetworksController']) =>
  state.disabledNetworks

type NetworkPressHandler = (chainId: bigint) => void

const NetworkConnectionRow: FC<{
  network: Network
  isLast: boolean
  onPress: NetworkPressHandler
}> = ({ network, isLast, onPress }) => {
  const { t } = useTranslation()
  const { theme } = useTheme()

  const rpcTypeLabels = useRpcTypeLabels()
  const connectionLabel = network.disabled
    ? t('Disabled')
    : getRpcConnectionLabel(network, rpcTypeLabels)

  return (
    <HoverablePressable
      onPress={() => onPress(network.chainId)}
      testID={`network-connection-${network.chainId.toString()}`}
      style={[
        flexbox.directionRow,
        flexbox.alignCenter,
        spacings.pvSm,
        !isLast && { borderBottomWidth: 1, borderBottomColor: theme.secondaryBorder }
      ]}
    >
      <NetworkIcon id={network.chainId.toString()} name={network.name} size={32} />
      <View style={[flexbox.flex1, spacings.mhTy]}>
        <Text fontSize={14} weight="medium" numberOfLines={1}>
          {network.name}
        </Text>
        <Text fontSize={12} appearance="secondaryText" numberOfLines={1}>
          {connectionLabel}
        </Text>
      </View>
      <ChevronRightIcon color={theme.iconPrimary} />
    </HoverablePressable>
  )
}

const MemoizedNetworkConnectionRow = React.memo(NetworkConnectionRow)

const NetworkConnectionGroup: FC<{ networks: Network[]; onNetworkPress: NetworkPressHandler }> = ({
  networks,
  onNetworkPress
}) => (
  <ItemPanel style={spacings.pv0}>
    {networks.map((network, index) => (
      <MemoizedNetworkConnectionRow
        key={network.chainId.toString()}
        network={network}
        isLast={index === networks.length - 1}
        onPress={onNetworkPress}
      />
    ))}
  </ItemPanel>
)

const MemoizedNetworkConnectionGroup = React.memo(NetworkConnectionGroup)

/** Every network and how the wallet connects to it. A press opens the network's RPC sheet */
const NetworkConnectionList = () => {
  const { t } = useTranslation()
  // Apart, as the wallet connects only to the enabled ones
  const { state: enabledNetworks } = useController('NetworksController', selectEnabledNetworks)
  const { state: disabledNetworks } = useController('NetworksController', selectDisabledNetworks)
  const { ref: rpcSheetRef, open: openRpcSheet, close: closeRpcSheet } = useSheetRef()
  const [selectedChainId, setSelectedChainId] = useState<bigint | null>(null)

  const handleNetworkPress = useCallback(
    (chainId: bigint) => {
      setSelectedChainId(chainId)
      openRpcSheet()
    },
    [openRpcSheet]
  )

  return (
    <View>
      <Text fontSize={14} appearance="secondaryText" style={spacings.mbSm}>
        {t(
          'By default, each network uses the Ambire RPC proxy. It passes your requests on to RPC providers.'
        )}
      </Text>
      <MemoizedNetworkConnectionGroup
        networks={enabledNetworks}
        onNetworkPress={handleNetworkPress}
      />
      {!!disabledNetworks.length && (
        <>
          <Text fontSize={14} weight="medium" style={[spacings.mtLg, spacings.mbTy]}>
            {t('Disabled networks')}
          </Text>
          <MemoizedNetworkConnectionGroup
            networks={disabledNetworks}
            onNetworkPress={handleNetworkPress}
          />
        </>
      )}
      <Text fontSize={12} appearance="secondaryText" style={spacings.mtSm}>
        {t(
          'Whoever runs an RPC sees your IP address, your accounts, balances and the transactions you send on that network.'
        )}
      </Text>
      <NetworkRpcBottomSheet
        sheetRef={rpcSheetRef}
        closeBottomSheet={closeRpcSheet}
        chainId={selectedChainId}
      />
    </View>
  )
}

export default React.memo(NetworkConnectionList)
