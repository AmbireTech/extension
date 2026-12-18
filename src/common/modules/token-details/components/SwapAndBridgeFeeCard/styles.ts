import { StyleSheet, ViewStyle } from 'react-native'

import { SPACING_SM } from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import { getPillRadius } from '@common/styles/utils/common'

interface Styles {
  card: ViewStyle
}

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Styles>({
    card: {
      backgroundColor: theme.secondaryBackground,
      // Concentric with the 36 tall small button in its corner, 12 in
      borderRadius: getPillRadius(36) + SPACING_SM
    }
  })

export default getStyles
