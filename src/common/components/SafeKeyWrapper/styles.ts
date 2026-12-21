import { StyleSheet, ViewStyle } from 'react-native'

import { ThemeProps } from '@common/styles/themeConfig'
import { SPACING_TY } from '@common/styles/spacings'

interface Style {
  icon: ViewStyle
}

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Style>({
    icon: {
      marginLeft: SPACING_TY
    }
  })

export default getStyles
