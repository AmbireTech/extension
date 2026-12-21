import { StyleSheet, TextStyle, ViewStyle } from 'react-native'

import { getMenuPanelStyle, MENU_ITEM_RADIUS } from '@common/components/Dropdown/styles'
import spacings, { SPACING_LG, SPACING_SM } from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import flexbox from '@common/styles/utils/flexbox'

interface Style {
  container: ViewStyle
  overlay: ViewStyle
  title: TextStyle
  key: ViewStyle
  spinner: ViewStyle
}

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Style>({
    container: {
      position: 'absolute',
      bottom: 64,
      transform: [
        {
          translateY: -SPACING_LG
        }
      ],
      // The panel of every menu, with its options 12 in from every side
      ...getMenuPanelStyle(theme),
      padding: SPACING_SM,
      // The sign flow can be in a sheet, so the component puts this above the sheets
      zIndex: 8
    },
    overlay: {
      width: '100%',
      height: '100%',
      position: 'absolute',
      top: 0,
      left: 0,
      backgroundColor: theme.backdrop,
      zIndex: 7
    },
    // The heading of a menu, lined up with the options' content
    title: {
      ...spacings.phTy,
      ...spacings.pbTy
    },
    // An option of the menu, concentric with its corners
    key: {
      borderRadius: MENU_ITEM_RADIUS,
      overflow: 'hidden'
    },
    spinner: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      ...flexbox.center
    }
  })

export default getStyles
