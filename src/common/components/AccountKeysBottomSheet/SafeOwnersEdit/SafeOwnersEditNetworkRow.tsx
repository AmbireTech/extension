import React, { useCallback } from 'react'
import { View } from 'react-native'

import Checkbox from '@common/components/Checkbox'
import NetworkIcon from '@common/components/NetworkIcon'
import Text from '@common/components/Text'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

import getStyles from './styles'

type Props = {
  chainId: bigint
  name: string
  isSelected: boolean
  onToggle: (chainId: bigint) => void
}

/** A network of the group on the owners edit screen, to pick whether the change applies there */
const SafeOwnersEditNetworkRow = ({ chainId, name, isSelected, onToggle }: Props) => {
  const { styles } = useTheme(getStyles)
  const handleValueChange = useCallback(() => onToggle(chainId), [onToggle, chainId])

  return (
    <View>
      <View style={styles.divider} />
      <Checkbox
        value={isSelected}
        onValueChange={handleValueChange}
        style={[spacings.pvSm, spacings.mb0]}
        testID={`safe-owners-edit-network-${chainId}`}
      >
        <View style={[flexbox.directionRow, flexbox.alignCenter, flexbox.flex1]}>
          <NetworkIcon id={chainId.toString()} size={20} withTooltip={false} />
          <Text fontSize={14} style={spacings.mlSm}>
            {name}
          </Text>
        </View>
      </Checkbox>
    </View>
  )
}

export default React.memo(SafeOwnersEditNetworkRow)
