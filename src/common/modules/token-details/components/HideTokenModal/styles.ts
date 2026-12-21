import { StyleSheet, ViewStyle } from 'react-native'

import { SPACING, SPACING_XL } from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import { FLEXIBLE_PILL_RADIUS } from '@common/styles/utils/common'

interface Style {
  modal: ViewStyle
  button: ViewStyle
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Style>({
    modal: {
      paddingTop: SPACING_XL,
      paddingHorizontal: SPACING,
      paddingBottom: SPACING,
      width: 400
    },
    button: {
      borderRadius: FLEXIBLE_PILL_RADIUS,
      paddingVertical: SPACING,
      paddingHorizontal: SPACING_XL
    }
  })

export default getStyles
