import { ImageStyle, StyleSheet } from 'react-native'

import { isMobile } from '@common/config/env'
import { ThemeProps } from '@common/styles/themeConfig'
import { getIconTileRadius } from '@common/styles/utils/common'

// The app icon's size before `responsiveSizeMultiplier` (see `RequestingDappInfo`)
const ICON_SIZE = 48

interface Style {
  image: ImageStyle
  fallbackIcon: ImageStyle
}

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Style>({
    image: {
      alignSelf: isMobile ? 'center' : 'flex-start',
      borderRadius: getIconTileRadius(ICON_SIZE)
    },
    fallbackIcon: {
      backgroundColor: theme.secondaryBackground,
      alignSelf: isMobile ? 'center' : 'flex-start',
      borderRadius: getIconTileRadius(ICON_SIZE)
    }
  })

export default getStyles
