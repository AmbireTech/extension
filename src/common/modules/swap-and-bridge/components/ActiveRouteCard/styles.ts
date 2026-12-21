import { StyleSheet, ViewStyle } from 'react-native'

import spacings, { SPACING } from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import { BORDER_RADIUS_INNER_CARD } from '@common/styles/utils/common'

interface Style {
  container: ViewStyle
  closeIcon: ViewStyle
}

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Style>({
    container: {
      backgroundColor: theme.secondaryBackground,
      borderRadius: BORDER_RADIUS_INNER_CARD,
      ...spacings.ph,
      ...spacings.pt,
      ...spacings.pb
    },
    closeIcon: {
      position: 'absolute',
      right: SPACING,
      top: SPACING
    }
  })

export default getStyles
