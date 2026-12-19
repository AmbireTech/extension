import { StyleSheet, ViewStyle } from 'react-native'

import spacings from '@common/styles/spacings'
import { getPillRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

/** The circle of the new design, with a 16 check */
export const CHECKBOX_SIZE = 24
export const CHECKBOX_CHECK_SIZE = 16
export const CHECKBOX_BORDER_WIDTH = 1.5
const CARD_MIN_HEIGHT = 52
const CARD_RADIUS = 20

interface Style {
  container: ViewStyle
  checkbox: ViewStyle
  bareCheckbox: ViewStyle
  card: ViewStyle
  cardCheckbox: ViewStyle
  cardLabel: ViewStyle
}

const styles = StyleSheet.create<Style>({
  container: {
    ...flexbox.directionRow,
    ...spacings.mb
  },
  checkbox: {
    width: CHECKBOX_SIZE,
    height: CHECKBOX_SIZE,
    borderRadius: getPillRadius(CHECKBOX_SIZE),
    borderWidth: CHECKBOX_BORDER_WIDTH,
    ...flexbox.alignCenter,
    ...flexbox.justifyCenter
  },
  // Keeps whatever follows the circle in a row (an avatar, a name) off it
  bareCheckbox: {
    ...spacings.mrSm
  },
  // A checkbox with text sits in its own card, which turns accent (or red) when checked
  card: {
    ...flexbox.alignCenter,
    minHeight: CARD_MIN_HEIGHT,
    borderRadius: CARD_RADIUS,
    borderWidth: 1,
    ...spacings.ph,
    ...spacings.pvSm
  },
  cardCheckbox: {
    ...spacings.mrSm
  },
  cardLabel: {
    flexShrink: 1
  }
})

export default styles
