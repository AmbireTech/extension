import { StyleSheet, ViewStyle } from 'react-native'

import spacings, { SPACING_SM } from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import { getPillRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

interface Style {
  card: ViewStyle
  divider: ViewStyle
  stepper: ViewStyle
  stepperButton: ViewStyle
  stepperButtonDisabled: ViewStyle
  stepperDivider: ViewStyle
  minusSign: ViewStyle
  minusSignBar: ViewStyle
}

const STEPPER_HEIGHT = 36
/** The size of the icons in the stepper buttons */
export const STEPPER_ICON_SIZE = 18

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Style>({
    card: {
      // The stepper sits in the top-right corner, 12 in plus the 1px border
      borderRadius: getPillRadius(STEPPER_HEIGHT) + SPACING_SM + 1,
      ...spacings.phSm,
      borderWidth: 1,
      borderColor: theme.secondaryBorder,
      backgroundColor: theme.secondaryBackground
    },
    divider: {
      height: 1,
      backgroundColor: theme.secondaryBorder
    },
    stepper: {
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      height: STEPPER_HEIGHT,
      borderRadius: STEPPER_HEIGHT / 2,
      backgroundColor: theme.hoverBackground
    },
    stepperButton: {
      ...flexbox.center,
      ...spacings.phSm,
      height: STEPPER_HEIGHT
    },
    stepperButtonDisabled: {
      opacity: 0.4
    },
    stepperDivider: {
      width: 1,
      height: STEPPER_HEIGHT / 2,
      backgroundColor: theme.secondaryBorder
    },
    // The size of the plus icon in the other stepper button, so both buttons are as wide
    minusSign: {
      ...flexbox.center,
      width: STEPPER_ICON_SIZE,
      height: STEPPER_ICON_SIZE
    },
    // As long and thick as an arm of the plus icon at that size, with the same round ends
    minusSignBar: {
      width: 12,
      height: 1.5,
      borderRadius: 0.75,
      backgroundColor: theme.primaryText
    }
  })

export default getStyles
