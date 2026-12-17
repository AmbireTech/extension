import { StyleSheet, TextStyle, ViewStyle } from 'react-native'

import spacings, { SPACING_MI } from '@common/styles/spacings'
import { THEME_TYPES, ThemeProps, ThemeType } from '@common/styles/themeConfig'
import { FLEXIBLE_PILL_RADIUS } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import text from '@common/styles/utils/text'

interface Style {
  container: ViewStyle
  element: ViewStyle
  activeElement: ViewStyle
  text: TextStyle
  activeText: TextStyle
}

const getStyles = (theme: ThemeProps, themeType: ThemeType) =>
  StyleSheet.create<Style>({
    container: {
      ...flexbox.directionRow,
      alignSelf: 'stretch',
      paddingHorizontal: SPACING_MI / 2,
      paddingVertical: SPACING_MI / 2,
      // A pill, as are the segments, which sit evenly 2 in from it
      borderRadius: FLEXIBLE_PILL_RADIUS,
      backgroundColor:
        themeType === THEME_TYPES.DARK ? theme.secondaryBackground : theme.tertiaryBackground
    },
    element: {
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      ...flexbox.justifyCenter,
      ...flexbox.flex1,
      ...spacings.pvMi,
      ...spacings.phTy,
      borderRadius: FLEXIBLE_PILL_RADIUS
    },
    activeElement: {
      backgroundColor: theme.primaryBackground,
      shadowColor: theme.tertiaryText,
      shadowOffset: { width: 0, height: 1 },
      shadowRadius: 4,
      shadowOpacity: themeType === THEME_TYPES.DARK ? 0 : 0.25
    },
    text: {
      ...text.center,
      // Wraps next to an icon instead of pushing out of the element
      flexShrink: 1,
      fontSize: 14,
      color: theme.secondaryText
    },
    activeText: {
      color: themeType === THEME_TYPES.DARK ? theme.primaryAccent : theme.primaryText
    }
  })

export default getStyles
