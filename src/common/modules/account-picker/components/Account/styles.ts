import { StyleSheet, TextStyle, ViewStyle } from 'react-native'

import { getTextTypeStyle } from '@common/components/Text'
import spacings, { ROW_TWO_LINES_MIN_HEIGHT } from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import flexbox from '@common/styles/utils/flexbox'

interface Style {
  container: ViewStyle
  networkIcon: ViewStyle
  label: TextStyle
}

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Style>({
    container: {
      ...flexbox.directionRow,
      ...spacings.pvSm,
      ...flexbox.flex1,
      ...spacings.phSm,
      width: '100%',
      // The height of every two-line row, also with a badge under the address
      minHeight: ROW_TWO_LINES_MIN_HEIGHT
    },
    networkIcon: {
      borderRadius: 50,
      backgroundColor: theme.secondaryBackground,
      borderColor: theme.secondaryBorder,
      borderWidth: 1
    },
    label: {
      ...getTextTypeStyle('caption'),
      textTransform: 'none'
    }
  })

export default getStyles
