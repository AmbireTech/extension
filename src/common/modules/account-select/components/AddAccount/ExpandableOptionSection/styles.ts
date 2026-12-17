import { StyleSheet, ViewStyle } from 'react-native'

import { BUTTON_HEIGHT } from '@common/components/Button'
import spacings from '@common/styles/spacings'
import { ThemeProps, ThemeType } from '@common/styles/themeConfig'
import { BORDER_RADIUS_INNER_CARD } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

interface Style {
  optionsContainer: ViewStyle
  option: ViewStyle
  optionHovered: ViewStyle
}

const getStyles = (theme: ThemeProps, themeType: ThemeType) =>
  StyleSheet.create<Style>({
    optionsContainer: {},
    optionWrapper: {},
    option: {
      ...spacings.phSm,
      height: BUTTON_HEIGHT,
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      // 8 in from the edges of the option card it opens in
      borderRadius: BORDER_RADIUS_INNER_CARD
    },
    optionHovered: {
      backgroundColor: theme.primaryBackground
    }
  })

export default getStyles
