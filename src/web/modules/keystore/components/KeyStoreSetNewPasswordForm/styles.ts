import { StyleSheet, ViewStyle } from 'react-native'

import spacings from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import { BORDER_RADIUS_INNER_CARD } from '@common/styles/utils/common'

interface Style {
  currentEmailContainer: ViewStyle
}

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Style>({
    currentEmailContainer: {
      ...spacings.pvSm,
      ...spacings.phSm,
      borderRadius: BORDER_RADIUS_INNER_CARD,
      backgroundColor: theme.secondaryBackground
    }
  })

export default getStyles
