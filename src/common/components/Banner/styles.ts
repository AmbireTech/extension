import { StyleSheet, ViewStyle } from 'react-native'

import spacings from '@common/styles/spacings'
import { BORDER_RADIUS_NOTICE } from '@common/styles/utils/common'

interface Style {
  container: ViewStyle
}

const getStyles = () =>
  StyleSheet.create<Style>({
    container: {
      // An inline notice: 12 above and below, 16 on the sides
      ...spacings.ph,
      ...spacings.pvSm,
      ...spacings.mbTy,
      borderRadius: BORDER_RADIUS_NOTICE
    }
  })

export default getStyles
