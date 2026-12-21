import { StyleSheet, TextStyle, ViewStyle } from 'react-native'

import { getTextTypeStyle } from '@common/components/Text'
import { isAndroid } from '@common/config/env'
import spacings, { BLOCK_GAP, FIELD_LABEL_GAP } from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import { DISABLED_OPACITY, getPillRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

export interface Style {
  inputContainer: ViewStyle
  inputWrapper: ViewStyle
  input: TextStyle
  nativeInput: TextStyle
  button: ViewStyle
  buttonWithBackground: ViewStyle
  bottomLabel: TextStyle
  label: TextStyle
  leftIcon: ViewStyle
  disabled: ViewStyle
  tooltipWrapper: ViewStyle
  tooltip: ViewStyle
  errorContainer: ViewStyle
  customBottomLabelContainer: ViewStyle
}

export const INPUT_BORDER_WIDTH = 1.5
/** The field's outer height, border included, the same as a regular button */
export const INPUT_WRAPPER_HEIGHT = 50
/** The height inside the border */
export const INPUT_HEIGHT = INPUT_WRAPPER_HEIGHT - INPUT_BORDER_WIDTH * 2
const HINT_LINE_HEIGHT = 18
// Without its line height, which misaligns a single-line input on iOS
const { fontSize: FIELD_FONT_SIZE, fontFamily: FIELD_FONT_FAMILY } = getTextTypeStyle('body')

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Style>({
    inputContainer: {
      // Label, field and hint are one item, 16 from the next field
      marginBottom: BLOCK_GAP,
      zIndex: 10
    },
    inputWrapper: {
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      borderWidth: INPUT_BORDER_WIDTH,
      height: INPUT_WRAPPER_HEIGHT,
      borderRadius: getPillRadius(INPUT_WRAPPER_HEIGHT)
    },
    input: {
      // Centers the content (used because of the borderBottomWidth)
      fontSize: FIELD_FONT_SIZE,
      ...flexbox.flex1,
      height: INPUT_HEIGHT,
      borderWidth: 0,
      // The text starts 16 in, on the line of the label, the hint and the rows
      ...spacings.ph
    },
    nativeInput: {
      height: '100%',
      fontFamily: FIELD_FONT_FAMILY,
      color: theme.primaryText,
      fontSize: FIELD_FONT_SIZE,
      ...(isAndroid
        ? {
            includeFontPadding: false,
            paddingVertical: 0,
            paddingHorizontal: 0
          }
        : {})
    },
    // The hint line under the field, on the 16 content line like the label
    bottomLabel: {
      ...spacings.ph,
      marginTop: FIELD_LABEL_GAP,
      lineHeight: HINT_LINE_HEIGHT
    },
    label: {
      ...spacings.ph,
      marginBottom: FIELD_LABEL_GAP
    },
    button: {
      ...flexbox.justifyCenter,
      ...spacings.mlTy,
      ...spacings.mrTy,
      ...spacings.mvTy,
      ...spacings.pvMi,
      borderRadius: getPillRadius(INPUT_HEIGHT)
    },
    buttonWithBackground: {
      backgroundColor: theme.fill
    },
    leftIcon: {
      ...flexbox.justifyCenter,
      ...spacings.pl
    },
    disabled: {
      opacity: DISABLED_OPACITY
    },
    tooltipWrapper: {
      position: 'absolute',
      left: '100%',
      zIndex: 10
      // width: 350
    },
    tooltip: {
      ...spacings.mlTy,
      backgroundColor: theme.primaryBackground,
      ...spacings.phLg,
      ...spacings.pv,
      borderRadius: 6,
      borderColor: theme.secondaryBorder,
      borderWidth: 2
    },
    errorContainer: {
      ...flexbox.directionRow,
      ...flexbox.justifySpaceBetween
    },
    // The margin on top matches `bottomLabel`
    customBottomLabelContainer: {
      minHeight: FIELD_LABEL_GAP + HINT_LINE_HEIGHT
    }
  })

export default getStyles
