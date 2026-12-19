import { StyleSheet, ViewStyle } from 'react-native'

import { isWeb } from '@common/config/env'
import { ThemeProps } from '@common/styles/themeConfig'
import { getConcentricRadius, getPillRadius, hexToRgba } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

/** Height of the segmented control that switches the dashboard pages. 2 less on web, the denser pointer UI */
export const TABS_HEIGHT = isWeb ? 34 : 36
/** Gap between the control's edge and the selected segment */
export const TABS_PADDING = 3

interface Style {
  container: ViewStyle
  indicator: ViewStyle
  pendingBadge: ViewStyle
}

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Style>({
    container: {
      ...flexbox.directionRow,
      ...flexbox.flex1,
      height: TABS_HEIGHT,
      padding: TABS_PADDING,
      borderRadius: getPillRadius(TABS_HEIGHT),
      backgroundColor: theme.secondaryBackground
    },
    // The selected segment, a solid surface that slides between the tabs
    indicator: {
      position: 'absolute',
      top: TABS_PADDING,
      bottom: TABS_PADDING,
      left: TABS_PADDING,
      borderRadius: getConcentricRadius(getPillRadius(TABS_HEIGHT), TABS_PADDING),
      backgroundColor: theme.primaryBackground,
      shadowColor: theme.shadowPrimary,
      shadowOpacity: 0.12,
      shadowRadius: 3,
      shadowOffset: { width: 0, height: 1 },
      elevation: 1
    },
    pendingBadge: {
      // 6 because of the border of the badge
      marginLeft: 6,
      minWidth: 18,
      height: 18,
      borderRadius: 9,
      borderWidth: 2,
      borderColor: hexToRgba(theme.primaryAccent, 0.4),
      backgroundColor: theme.accentTint
    }
  })

export default getStyles
