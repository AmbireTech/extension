import { StyleSheet, ViewStyle } from 'react-native'

import spacings from '@common/styles/spacings'
import { ThemeProps, ThemeType } from '@common/styles/themeConfig'
import { BORDER_RADIUS_CARD, getConcentricRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

type Styles = {
  container: ViewStyle
  header: ViewStyle
  expandedHeader: ViewStyle
  providerData: ViewStyle
  positionData: ViewStyle
}

const getStyles = (theme: ThemeProps, themeType: ThemeType) =>
  StyleSheet.create<Styles>({
    container: {
      borderRadius: BORDER_RADIUS_CARD,
      ...spacings.mbTy,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: 'transparent',
      backgroundColor: theme.secondaryBackground
    },
    header: {
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      ...flexbox.justifySpaceBetween,
      ...spacings.pvSm,
      ...spacings.phSm,
      // Inside the container's 1px border
      borderRadius: getConcentricRadius(BORDER_RADIUS_CARD, 1),
      borderWidth: 1,
      borderColor: 'transparent'
    },
    expandedHeader: {
      backgroundColor: theme.tertiaryBackground,
      borderColor: 'transparent'
    },
    providerData: {
      ...flexbox.directionRow,
      ...flexbox.alignCenter
    },
    positionData: {
      ...flexbox.directionRow,
      ...flexbox.alignCenter
    }
  })

export default getStyles
