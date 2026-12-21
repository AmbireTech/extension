import { StyleSheet, TextStyle } from 'react-native'

import spacings from '@common/styles/spacings'

interface Style {
  titleRegular: TextStyle
  titleSmall: TextStyle
  bottomSpacing: TextStyle
}

const styles = StyleSheet.create<Style>({
  titleRegular: {
    letterSpacing: 0
  },
  titleSmall: {
    letterSpacing: 0.25
  },
  bottomSpacing: {
    ...spacings.pb
  }
})

export default styles
