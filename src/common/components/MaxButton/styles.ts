import { StyleSheet, ViewStyle } from 'react-native'

import spacings from '@common/styles/spacings'

interface Style {
  maxButton: ViewStyle
  maxButtonDisabled: ViewStyle
}

const getStyles = () =>
  StyleSheet.create<Style>({
    maxButton: {
      // A 22 pill, the height of a badge
      ...spacings.phSm,
      height: 22,
      justifyContent: 'center',
      borderRadius: 11
    },
    maxButtonDisabled: {
      opacity: 0.5
    }
  })

export default getStyles
