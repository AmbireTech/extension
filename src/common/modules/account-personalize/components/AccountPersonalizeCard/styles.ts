import { ImageStyle, StyleSheet, ViewStyle } from 'react-native'

import spacings from '@common/styles/spacings'
import { ThemeProps, ThemeType } from '@common/styles/themeConfig'
import { BORDER_RADIUS_CARD } from '@common/styles/utils/common'

interface Style {
  container: ViewStyle
  checkIcon: ViewStyle
  pfpSelectorItem: ImageStyle
}

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Style>({
    container: {
      backgroundColor: theme.primaryBackground,
      borderRadius: BORDER_RADIUS_CARD,
      borderWidth: 1,
      borderColor: theme.primaryBorder,
      // The same on every side, like the account cards
      ...spacings.phSm,
      ...spacings.pvSm,
      ...spacings.mbTy,
      width: '100%'
    },
    pfpSelectorItem: {
      height: 48,
      width: 48,
      borderRadius: 24
    },
    checkIcon: {
      position: 'absolute',
      right: 0,
      bottom: 0
    }
  })

export default getStyles
