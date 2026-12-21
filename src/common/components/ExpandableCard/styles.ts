import { StyleSheet, ViewStyle } from 'react-native'

import { ThemeProps } from '@common/styles/themeConfig'
import { BORDER_RADIUS_CARD } from '@common/styles/utils/common'

interface Style {
  container: ViewStyle
  hoverOverlay: ViewStyle
}

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Style>({
    // A white card on the page
    container: {
      backgroundColor: theme.primaryBackground,
      borderRadius: BORDER_RADIUS_CARD
    },
    hoverOverlay: {
      ...StyleSheet.absoluteFill,
      borderRadius: BORDER_RADIUS_CARD
    }
  })

export default getStyles
