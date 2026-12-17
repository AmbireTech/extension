import { StyleSheet, ViewStyle } from 'react-native'

import spacings, { SPACING_SM } from '@common/styles/spacings'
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
      ...flexbox.alignCenter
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
      ...flexbox.alignCenter,
      ...spacings.pvMd,
      ...spacings.phMd
    },
    contentBody: {
      backgroundColor: theme.secondaryBackground,
      ...spacings.pv,
      ...spacings.ph
    },
    tokenInfoContainer: {
      backgroundColor: theme.secondaryBackground,
      height: 36,
      ...spacings.phTy,
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      borderRadius: BORDER_RADIUS_INNER_CARD,
      ...flexbox.justifySpaceBetween
    },
    tokenInfoIconWrapper: {
      width: 32,
      height: 32,
      ...flexbox.alignCenter,
      ...flexbox.justifyCenter,
      ...spacings.mrMi
    }
  })

export default getStyles
