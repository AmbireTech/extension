import { StyleSheet, TextStyle, ViewStyle } from 'react-native'

import { ICON_BUTTON_SIZES } from '@common/components/IconButton'
import { ThemeProps } from '@common/styles/themeConfig'
import { POPOVER_BACKDROP_OPACITY } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

/** The height of an option, the 44 of an iOS menu item */
export const DROPDOWN_ITEM_HEIGHT = 44
/** The menu's padding above its first option and below its last */
export const DROPDOWN_VERTICAL_PADDING = 8
/** The slot a menu icon is centred in, whatever size it is drawn at */
export const MENU_ICON_SIZE = 24
/** The width and corner of an iOS pull-down menu */
export const DROPDOWN_WIDTH = 250
export const DROPDOWN_BORDER_RADIUS = 30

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
    // The grey circle of the icon buttons, which ends a row
    button: {
      width: ICON_BUTTON_SIZES.large,
      height: ICON_BUTTON_SIZES.large,
      borderRadius: ICON_BUTTON_SIZES.large / 2,
      backgroundColor: theme.hoverBackground,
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
    item: {
      height: DROPDOWN_ITEM_HEIGHT,
      paddingHorizontal: 20,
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
