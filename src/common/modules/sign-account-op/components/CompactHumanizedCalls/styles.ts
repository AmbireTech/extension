import type { ViewStyle } from 'react-native'
import { StyleSheet } from 'react-native'

import { SPACING_TY } from '@common/styles/spacings'
import {
  BORDER_RADIUS_INNER_CARD,
  getConcentricRadius,
  hexToRgba
} from '@common/styles/utils/common'

import type { ThemeProps } from '@common/styles/themeConfig'

interface Styles {
  item: ViewStyle
}

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Styles>({
    item: {
      minHeight: 28,
      // 8 in from the corners of the 16 box it usually sits in
      borderRadius: getConcentricRadius(BORDER_RADIUS_INNER_CARD, SPACING_TY),
      backgroundColor: hexToRgba(theme.primaryBackground, 0.75)
    }
  })

export default getStyles
