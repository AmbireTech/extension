import { StyleSheet, TextStyle, ViewStyle } from 'react-native'

import { isWeb } from '@common/config/env'
import { FONT_FAMILIES } from '@common/hooks/useFonts'
import spacings from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import { DISABLED_OPACITY, getPillRadius } from '@common/styles/utils/common'
import text from '@common/styles/utils/text'

/** The height of the tallest buttons (`large` and `regular`) */
export const BUTTON_HEIGHT = 50

interface Style {
  buttonContainer: ViewStyle
  buttonText: TextStyle
  buttonTextUnderline: TextStyle

  buttonContainerFilled: ViewStyle
  buttonContainerOutline: ViewStyle
  buttonContainerGhost: ViewStyle

  buttonContainerStylesSizeLarge: ViewStyle
  buttonContainerStylesSizeRegular: ViewStyle
  buttonContainerStylesSmaller: ViewStyle
  buttonContainerStylesSizeSmall: ViewStyle
  buttonContainerStylesSizeTiny: ViewStyle

  buttonTextStylesSizeLarge: TextStyle
  buttonTextStylesSizeRegular: TextStyle
  buttonTextStylesSizeSmaller: TextStyle
  buttonTextStylesSizeSmall: TextStyle
  buttonTextStylesSizeTiny: TextStyle

  disabled: ViewStyle
}

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Style>({
    // Default button container styles
    buttonContainer: {
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: 'transparent',
      // The tallest button's pill radius. A radius larger than half the height is drawn as half the
      // height, so every size, and a height a caller sets, is a full pill too
      borderRadius: getPillRadius(BUTTON_HEIGHT),
      // Without overflow and willChange there is a squared background
      // on webkit browsers when hardware acceleration is disabled
      overflow: 'hidden',
      ...(isWeb ? { willChange: 'opacity' } : {})
    },

    buttonText: {
      fontFamily: FONT_FAMILIES.MEDIUM,
      ...text.center
    },

    buttonTextUnderline: {
      textDecorationLine: 'underline'
    },

    // Button container styles by type. Every type but `outline` and `ghost` is a flat fill
    buttonContainerFilled: {
      borderWidth: 0
    },
    buttonContainerOutline: {
      borderColor: theme.primaryAccent
    },
    buttonContainerGhost: {
      backgroundColor: 'transparent',
      minHeight: 'auto',
      height: 'auto',
      ...spacings.pv0
    },

    // Button sizes: large and regular 50, smaller 40, small 36, tiny 32
    buttonContainerStylesSizeLarge: {
      height: BUTTON_HEIGHT,
      ...spacings.pvMi,
      ...spacings.phXl,
      ...spacings.mbSm
    },
    buttonContainerStylesSizeRegular: {
      height: BUTTON_HEIGHT,
      ...spacings.pvMi,
      ...spacings.phSm,
      ...spacings.mbSm
    },
    buttonContainerStylesSmaller: {
      height: 40,
      ...spacings.phSm,
      ...spacings.pvSm,
      ...spacings.mbSm
    },
    buttonContainerStylesSizeSmall: {
      height: 36,
      ...spacings.pvMi,
      ...spacings.phSm,
      ...spacings.mbTy
    },
    buttonContainerStylesSizeTiny: {
      height: 32,
      ...spacings.pvMi,
      ...spacings.phSm,
      ...spacings.mbTy
    },

    // Button text sizes (regular/small)
    buttonTextStylesSizeRegular: {
      fontSize: 14
    },
    buttonTextStylesSizeLarge: {
      fontSize: 14
    },
    buttonTextStylesSizeSmaller: {
      fontSize: 14
    },
    buttonTextStylesSizeSmall: {
      fontSize: 14,
      // On iOS no visual difference, but on Android, it vertically centers better
      lineHeight: 19
    },
    buttonTextStylesSizeTiny: {
      fontSize: 12,
      lineHeight: 19
    },

    // Default button disabled styles
    disabled: {
      opacity: DISABLED_OPACITY
    }
  })

export default getStyles
