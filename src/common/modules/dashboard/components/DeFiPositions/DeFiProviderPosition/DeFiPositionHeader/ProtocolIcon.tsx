import React, { FC } from 'react'
import { View } from 'react-native'
import { SvgProps } from 'react-native-svg'

import AaveLogo from '@common/assets/svg/AaveLogo'
import AmbireLogo from '@common/assets/svg/AmbireLogo'
import MorphoLogo from '@common/assets/svg/MorphoLogo'
import UniswapLogo from '@common/assets/svg/UniswapLogo'
import NetworkIcon from '@common/components/NetworkIcon'
import TokenIcon from '@common/components/TokenIcon'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import { getIconTileRadius } from '@common/styles/utils/common'

const POSITION_TO_ICON: {
  [key: string]: FC<SvgProps>
} = {
  Ambire: AmbireLogo,
  'Uniswap V3': UniswapLogo,
  'Uniswap V2': UniswapLogo,
  'AAVE v3': AaveLogo,
  'AAVE v2': AaveLogo,
  'AAVE v1': AaveLogo,
  // For the positions read on-chain (auto discovery off), which have no icon URL
  'AAVE v4': AaveLogo,
  'Uniswap V4': UniswapLogo,
  Morpho: MorphoLogo
}

const ProtocolIcon = ({
  providerName,
  chainId,
  iconUrl
}: {
  providerName: string
  chainId?: bigint
  iconUrl?: string
}) => {
  const { theme } = useTheme()
  const Icon = POSITION_TO_ICON[providerName]

  return (
    <View style={spacings.mrSm}>
      {iconUrl ? (
        <TokenIcon
          withContainer
          chainId={chainId}
          uri={iconUrl}
          containerHeight={32}
          containerWidth={32}
          width={24}
          height={24}
        />
      ) : Icon ? (
        <View>
          <View
            style={{
              width: 32,
              height: 32,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: theme.neutral200,
              borderRadius: getIconTileRadius(32)
            }}
          >
            <Icon width={24} height={24} />
          </View>
          {!!chainId && (
            <View
              style={{
                position: 'absolute',
                left: -1,
                top: -1,
                zIndex: 3,
                borderWidth: 1,
                borderColor: theme.neutral200,
                borderRadius: 12
              }}
            >
              <NetworkIcon id={chainId.toString()} size={14} />
            </View>
          )}
        </View>
      ) : null}
    </View>
  )
}
export default React.memo(ProtocolIcon)
