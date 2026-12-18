import { StyleSheet, ViewStyle } from 'react-native'

import spacings from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import { BORDER_RADIUS_INNER_CARD } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

interface Style {
  container: ViewStyle
  iconWrapper: ViewStyle
}

const getStyles = () =>
  StyleSheet.create<Style>({
    container: {
      // A row: its content 16 in
      ...spacings.ph,
      borderRadius: BORDER_RADIUS_INNER_CARD
    },
    iconWrapper: {
      width: 40,
      height: 40,
      ...flexbox.alignCenter,
      ...flexbox.justifyCenter,
      ...spacings.mrTy
    }
  })

export default getStyles
