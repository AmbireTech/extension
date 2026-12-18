import { StyleSheet, TextStyle, ViewStyle } from 'react-native'

import { BUTTON_HEIGHT } from '@common/components/Button'
import spacings, { SPACING } from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import { getPillRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import text from '@common/styles/utils/text'

interface Styles {
  container: ViewStyle
  secondaryContainer: ViewStyle
  text: TextStyle
  iconWrapper: ViewStyle
}

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Styles>({
    container: {
      width: 290,
      minHeight: 368,
      backgroundColor: theme.primaryBackground,
      ...flexbox.alignCenter,
      // The full-width button sits 16 in from the bottom corners
      borderRadius: getPillRadius(BUTTON_HEIGHT) + SPACING,
      ...spacings.ph,
      ...spacings.pb,
      ...spacings.ptLg
    },
    // An outlined card on the page, apart from the filled ones
    secondaryContainer: {
      backgroundColor: theme.pageBackground
    },
    text: text.center,
    iconWrapper: {
      height: 96,
      ...flexbox.alignCenter,
      ...flexbox.justifyCenter
    }
  })

export default getStyles
