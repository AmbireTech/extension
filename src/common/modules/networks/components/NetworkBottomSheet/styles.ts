import { StyleSheet, ViewStyle } from 'react-native'

import spacings, { ROW_MIN_HEIGHT } from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import { BORDER_RADIUS_CARD } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

interface Style {
  item: ViewStyle
}

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Style>({
    // A row: 16 on the sides, 12 above and below, at least one line's height
    item: {
      ...spacings.ph,
      ...spacings.pvSm,
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      ...spacings.mbTy,
      backgroundColor: theme.primaryBackground,
      borderRadius: BORDER_RADIUS_CARD,
      minHeight: ROW_MIN_HEIGHT
    }
  })

export default getStyles
