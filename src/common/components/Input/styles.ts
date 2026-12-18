import { StyleSheet, TextStyle, ViewStyle } from 'react-native'

import { isAndroid, isWeb } from '@common/config/env'
import { FONT_FAMILIES } from '@common/hooks/useFonts'
import spacings, { BLOCK_GAP, FIELD_LABEL_GAP } from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import { getPillRadius } from '@common/styles/utils/common'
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

export const INPUT_HEIGHT = 48
export const INPUT_WRAPPER_HEIGHT = INPUT_HEIGHT + 2 // 1px border top and bottom
// Fits one line of every label below the input, the 12px ones with an icon being the tallest
const BOTTOM_LABEL_LINE_HEIGHT = 18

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
      borderWidth: 1,
      height: INPUT_WRAPPER_HEIGHT,
      borderRadius: getPillRadius(INPUT_WRAPPER_HEIGHT)
    },
    input: {
      // Centers the content (used because of the borderBottomWidth)
      fontSize: 14,
      ...flexbox.flex1,
      height: INPUT_HEIGHT,
      borderWidth: 0,
      // The text starts 16 in, on the line of the label, the hint and the rows
      ...spacings.ph
    },
    nativeInput: {
      height: '100%',
      fontFamily: isWeb ? FONT_FAMILIES.REGULAR : FONT_FAMILIES.LIGHT,
      color: theme.secondaryText,
      fontSize: 14,
      ...(isAndroid
        ? {
            includeFontPadding: false,
            paddingVertical: 0,
            paddingHorizontal: 0
          }
        : {})
    },
    // The hint and the label: 6 from the field and 16 in, on the line of the field's text
    bottomLabel: {
      ...spacings.ph,
      marginTop: FIELD_LABEL_GAP,
      lineHeight: BOTTOM_LABEL_LINE_HEIGHT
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
      backgroundColor: theme.tertiaryBackground
    },
    leftIcon: {
      ...flexbox.justifyCenter,
      ...spacings.pl
    },
    disabled: {
      opacity: 0.6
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
      minHeight: FIELD_LABEL_GAP + BOTTOM_LABEL_LINE_HEIGHT
    }
  })

export default getStyles
