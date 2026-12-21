import React, { useCallback } from 'react'
import { Image, TouchableOpacity, View } from 'react-native'

import CheckCircleIcon from '@common/assets/svg/CheckCircleIcon'
import useTheme from '@common/hooks/useTheme'
import { playHaptic } from '@common/services/haptics'
import spacings from '@common/styles/spacings'

import getStyles from './styles'

interface Props {
  id: string
  isSelected: boolean
  source: any
  setSelectedAvatar: (id: string) => void
}

const AvatarsSelectorItem: React.FC<Props> = ({ id, isSelected, source, setSelectedAvatar }) => {
  const { styles, theme } = useTheme(getStyles)

  const handlePress = useCallback(() => {
    if (!isSelected) playHaptic('selection')
    setSelectedAvatar(id)
  }, [id, isSelected, setSelectedAvatar])

  return (
    <TouchableOpacity activeOpacity={1} onPress={handlePress}>
      <View style={spacings.mrTy} key={id}>
        <Image source={source} style={styles.pfpSelectorItem} resizeMode="contain" />
        {isSelected && (
          <CheckCircleIcon
            width={14}
            height={14}
            color={theme.successDecorative}
            style={styles.checkIcon}
          />
        )}
      </View>
    </TouchableOpacity>
  )
}

export default AvatarsSelectorItem
