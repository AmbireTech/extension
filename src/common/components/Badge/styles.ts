import { StyleSheet, ViewStyle } from 'react-native'

import spacings from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import flexbox from '@common/styles/utils/flexbox'

/** The badge's height, from the design */
export const BADGE_HEIGHT = 22

interface Style {
  container: ViewStyle
  badge: ViewStyle
  newBadge: ViewStyle
  outlineBadge: ViewStyle
}

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Style>({
    badge: {
      ...flexbox.alignCenter,
      ...flexbox.justifyCenter,
      ...spacings.phTy,
      height: BADGE_HEIGHT,
      // A full pill
      borderRadius: BADGE_HEIGHT / 2
    },
    container: {
      ...flexbox.directionRow
    },
    newBadge: {
      ...spacings.plTy,
      ...spacings.prMi,
      backgroundColor: theme.successDecorative,
      borderWidth: 1,
      borderColor: theme.neutral400
    },
    outlineBadge: {
      borderWidth: 1,
      borderColor: theme.tertiaryBorder
    }
  })

export default getStyles
