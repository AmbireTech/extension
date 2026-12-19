import { StyleSheet, ViewStyle } from 'react-native'

import spacings, { SPACING, SPACING_LG } from '@common/styles/spacings'
import { THEME_TYPES, ThemeProps, ThemeType } from '@common/styles/themeConfig'
import { BORDER_RADIUS_TAB_CARD } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import { TAB_CONTENT_WIDTH } from '@web/constants/spacings'

interface Style {
  background: ViewStyle
  container: ViewStyle
  contentContainer: ViewStyle
  header: ViewStyle
  panel: ViewStyle
  sideContainer: ViewStyle
}

export const SETTINGS_HEADER_HEIGHT = 64
/** The space between the content card's edges and the settings page drawn in it */
export const SETTINGS_PANEL_PADDING = SPACING_LG

/** A card of the settings tab, drawn like the dashboard's tab card on the brand background */
export const getSettingsCardStyle = (theme: ThemeProps): ViewStyle => ({
  backgroundColor: theme.pageBackground,
  borderRadius: BORDER_RADIUS_TAB_CARD,
  overflow: 'hidden',
  shadowColor: theme.neutral400,
  shadowOffset: { width: 0, height: 12 },
  shadowOpacity: 1,
  shadowRadius: 24
})

const getStyles = (theme: ThemeProps, themeType: ThemeType) =>
  StyleSheet.create<Style>({
    background: {
      ...flexbox.alignCenter,
      ...flexbox.flex1,
      // The browser tab is the flat brand background, like the tab around the dashboard card
      backgroundColor: theme.brandBackground
    },
    // The sidebar and the content are two cards, 16 apart and 24 from the tab's top and bottom
    container: {
      ...flexbox.directionRow,
      ...flexbox.flex1,
      ...spacings.pvLg
    },
    contentContainer: {
      marginHorizontal: SPACING,
      ...flexbox.flex1
    },
    header: {
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      ...flexbox.justifyEnd,
      height: SETTINGS_HEADER_HEIGHT
    },
    panel: {
      ...flexbox.flex1,
      width: 800,
      maxHeight: '100%',
      ...getSettingsCardStyle(theme)
    },
    sideContainer: {
      opacity: 0,
      // @ts-ignore
      pointerEvents: 'none'
    }
  })

export default getStyles
