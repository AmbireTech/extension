import { StyleSheet, TextStyle, ViewStyle } from 'react-native'

import { getTextTypeStyle } from '@common/components/Text'
import { isWeb } from '@common/config/env'
import spacings from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import { DISABLED_OPACITY, getPillRadius } from '@common/styles/utils/common'
import text from '@common/styles/utils/text'

/** The height of the tallest buttons (`large` and `regular`) */
export const BUTTON_HEIGHT = 50

interface Style {
  buttonContainer: ViewStyle
  buttonText: TextStyle
  buttonTextSizeSmall: TextStyle
  buttonTextSizeTiny: TextStyle
  buttonTextUnderline: TextStyle

  buttonContainerFilled: ViewStyle
  buttonContainerOutline: ViewStyle
  buttonContainerGhost: ViewStyle

  buttonContainerStylesSizeLarge: ViewStyle
  buttonContainerStylesSizeRegular: ViewStyle
  buttonContainerStylesSmaller: ViewStyle
  buttonContainerStylesSizeSmall: ViewStyle
  buttonContainerStylesSizeTiny: ViewStyle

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

    // The label shrinks with the button, like iOS's small and mini controls: 16 on the 50 tall
    // buttons, 14 on the 40 and 36 tall ones, 12 on the 32 tall one
    buttonText: {
      ...getTextTypeStyle('button'),
      ...text.center
    },
    buttonTextSizeSmall: getTextTypeStyle('label', 'semiBold'),
    buttonTextSizeTiny: getTextTypeStyle('caption', 'semiBold'),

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

    // Default button disabled styles
    disabled: {
      opacity: DISABLED_OPACITY
    }
  })

export default getStyles
