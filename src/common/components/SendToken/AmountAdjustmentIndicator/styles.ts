import { StyleSheet, TextStyle, ViewStyle } from 'react-native'

import flexbox from '@common/styles/utils/flexbox'

interface Styles {
  container: ViewStyle
  pressable: ViewStyle
  text: TextStyle
}

const styles = StyleSheet.create<Styles>({
  // Light grey, like the balance, so it stays secondary to the amount. No wider than the amount
  // column, so its text ellipsizes in it
  container: {
    ...flexbox.directionRow,
    ...flexbox.alignCenter,
    maxWidth: '100%'
  },
  // Lets the indicator inside shrink to the amount column too
  pressable: { maxWidth: '100%' },
  // Shrinks to fit a narrow amount column
  text: { flexShrink: 1 }
})

export default styles
