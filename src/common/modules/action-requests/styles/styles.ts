import { StyleSheet, ViewStyle } from 'react-native'

import { isMobile } from '@common/config/env'
import { ThemeProps, ThemeType } from '@common/styles/themeConfig'
import { BORDER_RADIUS_CARD } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import { SPACING_SM } from '@common/styles/spacings'

interface Style {
  dappInfoContainer: ViewStyle
  dappInfoContent: ViewStyle
  separator: ViewStyle
  boxWrapper: ViewStyle
}

const getStyles = (theme: ThemeProps, themeType: ThemeType) =>
  StyleSheet.create<Style>({
    dappInfoContainer: {
      ...(isMobile ? {} : flexbox.directionRow),
      ...flexbox.alignCenter
    },
    dappInfoContent: {
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      ...flexbox.flex1
    },
    separator: {
      width: 1,
      maxWidth: 1,
      flex: 1,
      marginHorizontal: SPACING_SM
    },
    boxWrapper: {
      borderRadius: BORDER_RADIUS_CARD,
      overflow: 'hidden',
      backgroundColor: theme.secondaryBackground,
      minHeight: 200
    }
  })

export default getStyles
