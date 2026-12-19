import { StyleSheet, TextStyle, ViewStyle } from 'react-native'

import { ICON_BUTTON_SIZES } from '@common/components/IconButton'
import { SPACING_SM } from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import { getConcentricRadius, POPOVER_BACKDROP_OPACITY } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

/** The height of an option, the 44 of an iOS menu item */
export const DROPDOWN_ITEM_HEIGHT = 44
/** The menu's padding above its first option and below its last, the same as its options' side inset */
export const DROPDOWN_VERTICAL_PADDING = SPACING_SM
/** The slot a menu icon is centred in, whatever size it is drawn at */
export const MENU_ICON_SIZE = 24
/** The width and corner of an iOS pull-down menu */
export const DROPDOWN_WIDTH = 250
export const DROPDOWN_BORDER_RADIUS = 30
/** An option's corner, concentric with the menu's as the option is 12 in from its side */
export const MENU_ITEM_RADIUS = getConcentricRadius(DROPDOWN_BORDER_RADIUS, SPACING_SM)

/**
 * The hover of a menu option that animates it: from the menu's grey `fill` with no opacity to the
 * `fill`, so only its opacity changes. From a solid colour, the grey would pass through a darker
 * shade, as its colour and its opacity would change together
 */
export const getMenuItemHoverValues = (theme: ThemeProps) => {
  const fill = String(theme.fill)

  return { from: `${fill.slice(0, fill.lastIndexOf(','))}, 0)`, to: fill }
}

/** The solid panel of a menu, with the soft drop shadow of an iOS menu. Every popover menu uses it */
export const getMenuPanelStyle = (theme: ThemeProps): ViewStyle => ({
  borderRadius: DROPDOWN_BORDER_RADIUS,
  backgroundColor: theme.primaryBackground,
  borderWidth: 0.5,
  borderColor: theme.primaryBorder,
  shadowColor: theme.shadowPrimary,
  shadowOpacity: 0.18,
  shadowRadius: 24,
  shadowOffset: { width: 0, height: 12 },
  elevation: 12
})
/** The option's text and icon inset from the menu's side */
const ITEM_CONTENT_INSET = 20

interface Style {
  button: ViewStyle
  dropdown: ViewStyle
  list: ViewStyle
  backdrop: ViewStyle
  item: ViewStyle
  itemHovered: ViewStyle
  iconSlot: ViewStyle
  itemLabel: TextStyle
}

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Style>({
    // The circle of the icon buttons, which ends a row. Its color comes from what it sits on
    button: {
      width: ICON_BUTTON_SIZES.large,
      height: ICON_BUTTON_SIZES.large,
      borderRadius: ICON_BUTTON_SIZES.large / 2,
      position: 'relative',
      ...flexbox.justifyCenter,
      ...flexbox.alignCenter
    },
    // Placed only: the surface draws the panel
    dropdown: {
      position: 'absolute',
      width: DROPDOWN_WIDTH
    },
    list: {
      paddingVertical: DROPDOWN_VERTICAL_PADDING
    },
    backdrop: {
      ...StyleSheet.absoluteFill,
      backgroundColor: theme.backdrop,
      opacity: POPOVER_BACKDROP_OPACITY
    },
    // 12 in from the menu's sides, so its hover fill is concentric with the menu's corners
    item: {
      height: DROPDOWN_ITEM_HEIGHT,
      marginHorizontal: SPACING_SM,
      paddingHorizontal: ITEM_CONTENT_INSET - SPACING_SM,
      borderRadius: MENU_ITEM_RADIUS,
      columnGap: 12,
      ...flexbox.directionRow,
      ...flexbox.alignCenter
    },
    iconSlot: {
      width: MENU_ICON_SIZE,
      height: MENU_ICON_SIZE,
      ...flexbox.center
    },
    itemHovered: {
      backgroundColor: theme.fill
    },
    itemLabel: {
      flex: 1,
      letterSpacing: -0.4
    }
  })

export default getStyles
