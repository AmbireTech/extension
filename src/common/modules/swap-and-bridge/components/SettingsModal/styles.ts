import { StyleSheet, ViewStyle } from 'react-native'

import {
  DROPDOWN_ITEM_HEIGHT,
  DROPDOWN_WIDTH,
  getMenuPanelStyle,
  MENU_ITEM_RADIUS
} from '@common/components/Dropdown/styles'
import spacings, { SPACING_SM } from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import flexbox from '@common/styles/utils/flexbox'

interface Style {
  settingModal: ViewStyle
  title: ViewStyle
  option: ViewStyle
  optionHovered: ViewStyle
}

export const SETTINGS_MODAL_WIDTH = DROPDOWN_WIDTH

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Style>({
    // The panel of every menu, with its options 12 in from every side
    settingModal: {
      position: 'absolute',
      width: SETTINGS_MODAL_WIDTH,
      ...getMenuPanelStyle(theme),
      padding: SPACING_SM
    },
    // The heading of a menu, lined up with the options' content
    title: {
      ...spacings.phTy,
      ...spacings.pbTy
    },
    // An option of the menu, concentric with its corners, with the check of the chosen one at its end
    option: {
      height: DROPDOWN_ITEM_HEIGHT,
      ...spacings.phTy,
      borderRadius: MENU_ITEM_RADIUS,
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      ...flexbox.justifySpaceBetween
    },
    optionHovered: {
      backgroundColor: theme.fill
    }
  })

export default getStyles
