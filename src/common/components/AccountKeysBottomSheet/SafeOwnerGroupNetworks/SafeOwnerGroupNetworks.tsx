import React from 'react'
import { StyleProp, View, ViewStyle } from 'react-native'

import NetworkIcon from '@common/components/NetworkIcon'
import flexbox from '@common/styles/utils/flexbox'

type Props = {
  chainIds: bigint[]
  size?: number
  style?: StyleProp<ViewStyle>
}

const DEFAULT_ICON_SIZE = 20
/** How much of each icon the next one covers, as on the "Owner on" badge */
const OVERLAP_RATIO = 0.35

/** The icons of the networks of a group of Safe owners, overlapping each other */
const SafeOwnerGroupNetworks = ({ chainIds, size = DEFAULT_ICON_SIZE, style }: Props) => (
  <View style={[flexbox.directionRow, flexbox.alignCenter, flexbox.wrap, style]}>
    {chainIds.map((chainId, index) => (
      <NetworkIcon
        key={chainId.toString()}
        id={chainId.toString()}
        size={size}
        withTooltip
        style={{ marginLeft: index ? -Math.round(size * OVERLAP_RATIO) : 0 }}
      />
    ))}
  </View>
)

export default React.memo(SafeOwnerGroupNetworks)
