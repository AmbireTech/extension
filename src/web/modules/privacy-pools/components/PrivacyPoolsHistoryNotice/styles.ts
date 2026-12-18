import { StyleSheet, TextStyle, ViewStyle } from 'react-native'

import spacings from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import { BORDER_RADIUS_CARD } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

interface Style {
  centeredText: TextStyle
  container: ViewStyle
  emptyContainer: ViewStyle
}

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Style>({
    container: {
      borderRadius: BORDER_RADIUS_CARD,
      ...spacings.phSm,
      backgroundColor: theme.secondaryBackground,
      overflow: 'hidden'
    },
    emptyContainer: {
      ...flexbox.alignCenter,
      ...spacings.pvLg,
      ...spacings.phSm
    },
    centeredText: {
      textAlign: 'center'
    }
  })

export default getStyles
