import { StyleSheet, ViewStyle } from 'react-native'

import spacings, { ICON_TEXT_GAP, ROW_MIN_HEIGHT } from '@common/styles/spacings'
import { THEME_TYPES, ThemeProps, ThemeType } from '@common/styles/themeConfig'
import common, { BORDER_RADIUS_CARD, BORDER_RADIUS_INNER_CARD } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

interface Styles {
  container: ViewStyle
  dappSafetyBanners: ViewStyle
  content: ViewStyle
  contentHeader: ViewStyle
  contentBody: ViewStyle
  tokenInfoContainer: ViewStyle
  tokenInfoIconWrapper: ViewStyle
}

const getStyles = (theme: ThemeProps, themeType: ThemeType) =>
  StyleSheet.create<Styles>({
    container: {
      ...flexbox.alignCenter,
      marginHorizontal: 'auto',
      ...flexbox.flex1,
      maxWidth: 422
    },
    dappSafetyBanners: {
      ...common.fullWidth,
      ...spacings.mbLg
    },
    content: {
      ...common.fullWidth,
      borderRadius: BORDER_RADIUS_CARD,
      overflow: 'hidden',
      backgroundColor: theme.tertiaryBackground
    },
    contentHeader: {
      ...flexbox.flex1,
      ...flexbox.alignCenter,
      ...spacings.pv,
      ...spacings.ph
    },
    contentBody: {
      backgroundColor: theme.secondaryBackground,
      ...spacings.pv,
      ...spacings.ph
    },
    tokenInfoContainer: {
      backgroundColor: theme.secondaryBackground,
      minHeight: ROW_MIN_HEIGHT,
      ...spacings.ph,
      ...spacings.pvSm,
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      borderRadius: BORDER_RADIUS_INNER_CARD,
      ...flexbox.justifySpaceBetween
    },
    tokenInfoIconWrapper: {
      ...flexbox.alignCenter,
      ...flexbox.justifyCenter,
      marginRight: ICON_TEXT_GAP
    }
  })

export default getStyles
