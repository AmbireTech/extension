import { StyleSheet, ViewStyle } from 'react-native'

import spacings from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import { BORDER_RADIUS_CARD } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

type Style = {
  tokenInfoAndIcon: ViewStyle
  tokenInfo: ViewStyle
  balance: ViewStyle
}

const getStyles = (theme: ThemeProps): Style =>
  StyleSheet.create({
    tokenInfoAndIcon: {
      ...flexbox.directionRow,
      // A two-line row with a 40 icon
      ...spacings.pvSm,
      ...spacings.ph,
      ...spacings.mb,
      ...flexbox.alignCenter,
      backgroundColor: theme.secondaryBackground,
      borderRadius: BORDER_RADIUS_CARD
    },
    tokenInfo: {
      ...spacings.mlSm,
      ...flexbox.flex1,
      ...flexbox.alignStart
    },
    balance: {
      ...flexbox.flex1,
      ...flexbox.alignSelfStart,
      ...flexbox.wrap
    }
  })

export default getStyles
