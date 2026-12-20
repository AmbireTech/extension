import React, { FC, memo, useCallback } from 'react'
import { Linking, Pressable, View } from 'react-native'

import useNetworksContext from '@benzin/hooks/useBenzinNetworksContext'
import InfoIcon from '@common/assets/svg/InfoIcon'
import NetworkIcon from '@common/components/NetworkIcon'
import SkeletonLoader from '@common/components/SkeletonLoader'
import Text, { TextType } from '@common/components/Text'
import { isMobile } from '@common/config/env'
import useController from '@common/hooks/useController'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

// The default NetworkIcon size (32) is too large next to the humanized text on mobile
const CHAIN_ICON_SIZE = isMobile ? 24 : 32

interface Props {
  chainId: bigint
  marginRight?: number
  textType?: TextType
}

const selectNetworks = (state: AllControllersMappingType['NetworksController']) => state.networks

const ChainVisualization: FC<Props> = ({ chainId, marginRight, textType }) => {
  const { benzinNetworks, loadingBenzinNetworks = [] } = useNetworksContext()
  const { state: networks } = useController('NetworksController', selectNetworks)
  const actualNetworks = networks ?? benzinNetworks
  const isNetworkLoading = loadingBenzinNetworks.includes(chainId)
  const destinationNetwork = actualNetworks.find((n) => n.chainId === chainId)

  const handleLink = useCallback(
    () => Linking.openURL(`https://chainlist.org/chain/${chainId}`),
    [chainId]
  )

  return (
    <View style={{ ...flexbox.directionRow, ...flexbox.alignCenter, marginRight }}>
      {destinationNetwork && !isNetworkLoading && (
        <>
          <NetworkIcon
            id={destinationNetwork.chainId.toString()}
            benzinNetwork={destinationNetwork}
            size={CHAIN_ICON_SIZE}
          />
          <Text onPress={handleLink} type={textType} weight="semiBold" style={spacings.mlMi}>
            {destinationNetwork.name}
          </Text>
        </>
      )}
      {!destinationNetwork && !isNetworkLoading && (
        <Text onPress={handleLink} type={textType} weight="semiBold">
          {`Chain with id ${chainId}`}
        </Text>
      )}
      {isNetworkLoading && <SkeletonLoader width={140} height={20} />}
      <Pressable style={spacings.mlMi} onPress={handleLink}>
        <InfoIcon width={14} height={14} />
      </Pressable>
    </View>
  )
}

export default memo(ChainVisualization)
