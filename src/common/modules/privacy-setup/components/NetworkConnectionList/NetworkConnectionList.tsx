import React, { FC, useCallback, useMemo, useState } from 'react'
import { View } from 'react-native'

import type { Network } from '@ambire-common/interfaces/network'
import RightArrowIcon from '@common/assets/svg/RightArrowIcon'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import HoverablePressable from '@common/components/HoverablePressable'
import NetworkIcon from '@common/components/NetworkIcon'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import useTheme from '@common/hooks/useTheme'
import NetworkRpcBottomSheet from '@common/modules/privacy-setup/components/NetworkRpcBottomSheet'
import {
  getNetworkConnectionType,
  getReadableRpcUrl
} from '@common/modules/privacy-setup/helpers/rpc'
import useRpcTypeLabels from '@common/modules/privacy-setup/hooks/useRpcTypeLabels'
import spacings from '@common/styles/spacings'
import common from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const selectAllNetworks = (state: AllControllersMappingType['NetworksController']) =>
  state.allNetworks

const NetworkConnectionRow: FC<{
  network: Network
  isLast: boolean
  onPress: (chainId: bigint) => void
}> = ({ network, isLast, onPress }) => {
  const { t } = useTranslation()
  const { theme } = useTheme()

  const rpcTypeLabels = useRpcTypeLabels()

  const connectionLabel = useMemo(() => {
    const connectionType = getNetworkConnectionType(network)
    if (connectionType === 'disabled') return t('Disabled')
    if (connectionType === 'ambire') return rpcTypeLabels.ambire

    return `${rpcTypeLabels[connectionType]} · ${getReadableRpcUrl(network.selectedRpcUrl)}`
  }, [network, rpcTypeLabels, t])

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
      <RightArrowIcon color={theme.iconSecondary} />
    </HoverablePressable>
  )
}

const MemoizedNetworkConnectionRow = React.memo(NetworkConnectionRow)

/** Every network and how the wallet connects to it. A press opens the network's RPC sheet */
const NetworkConnectionList = () => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { state: allNetworks } = useController('NetworksController', selectAllNetworks)
  const { ref: rpcSheetRef, open: openRpcSheet, close: closeRpcSheet } = useSheetRef()
  const [selectedChainId, setSelectedChainId] = useState<bigint | null>(null)

  // Apart, as the wallet connects only to the enabled ones
  const enabledNetworks = useMemo(() => allNetworks.filter((n) => !n.disabled), [allNetworks])
  const disabledNetworks = useMemo(() => allNetworks.filter((n) => n.disabled), [allNetworks])

  const handleNetworkPress = useCallback(
    (chainId: bigint) => {
      setSelectedChainId(chainId)
      openRpcSheet()
    },
    [openRpcSheet]
  )

  const renderNetworks = (networks: Network[]) => (
    <View
      style={[
        common.borderRadiusPrimary,
        spacings.phSm,
        { backgroundColor: theme.secondaryBackground }
      ]}
    >
      {networks.map((network, index) => (
        <MemoizedNetworkConnectionRow
          key={network.chainId.toString()}
          network={network}
          isLast={index === networks.length - 1}
          onPress={handleNetworkPress}
        />
      ))}
    </View>
  )

  return (
    <View>
      <Text fontSize={14} appearance="secondaryText" style={spacings.mbSm}>
        {t(
          'By default, each network uses the Ambire RPC proxy. It passes your requests on to RPC providers.'
        )}
      </Text>
      {renderNetworks(enabledNetworks)}
      {!!disabledNetworks.length && (
        <>
          <Text fontSize={14} weight="medium" style={[spacings.mtLg, spacings.mbTy]}>
            {t('Disabled networks')}
          </Text>
          {renderNetworks(disabledNetworks)}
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
