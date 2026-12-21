import React, { useCallback } from 'react'
import { Pressable, View } from 'react-native'

import Checkbox from '@common/components/Checkbox'
import NetworkIcon from '@common/components/NetworkIcon'
import Text from '@common/components/Text'
import useTheme from '@common/hooks/useTheme'
import { playHaptic } from '@common/services/haptics'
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
  // Only the row press: the checkbox inside it plays its own haptic and doesn't reach the row
  const handlePress = useCallback(() => {
    playHaptic('selection')
    onToggle(chainId)
  }, [onToggle, chainId])

  // A row of the grouped card, so a bare circle: a checkbox card would be a card in a card
  return (
    <View>
      <View style={styles.divider} />
      <Pressable
        onPress={handlePress}
        style={[flexbox.directionRow, flexbox.alignCenter, spacings.pvSm]}
      >
        <Checkbox
          value={isSelected}
          onValueChange={handleValueChange}
          style={spacings.mb0}
          testID={`safe-owners-edit-network-${chainId}`}
        />
        <NetworkIcon id={chainId.toString()} size={20} withTooltip={false} />
        <Text fontSize={14} style={spacings.mlSm}>
          {name}
        </Text>
      </Pressable>
    </View>
  )
}

export default React.memo(SafeOwnersEditNetworkRow)
