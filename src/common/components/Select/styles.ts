import { ImageStyle, StyleSheet, ViewProps, ViewStyle } from 'react-native'

import { BOTTOM_SHEET_Z_INDEX } from '@common/components/BottomSheet/styles'
import { DROPDOWN_BORDER_RADIUS } from '@common/components/Dropdown/styles'
import { isMobile } from '@common/config/env'
import spacings, { BLOCK_GAP, ICON_TEXT_GAP, SPACING_SM, SPACING_TY } from '@common/styles/spacings'
import { ThemeProps, ThemeType } from '@common/styles/themeConfig'
import { INPUT_BORDER_WIDTH } from '@common/components/Input/styles'
import common, {
  BORDER_RADIUS_INNER_CARD,
  getConcentricRadius,
  getPillRadius
} from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

interface Style {
  selectContainer: ViewStyle
  selectBorderWrapper: ViewStyle
  select: ViewStyle
  smSelect: ViewStyle
  mdSelect: ViewStyle
  menuContainer: ViewStyle
  menuOption: ViewProps
  dropdownMenuOption: ViewStyle
  menuOptionWithIcon: ViewStyle
  smMenuOption: ViewStyle
  mdMenuOption: ViewStyle
  sheetMenuOption: ViewStyle
  optionIcon: ImageStyle
}

export const DEFAULT_SELECT_SIZE = 'md'
export const SELECT_SIZE_TO_HEIGHT = {
  sm: 36,
  md: 50
}
export const MAX_MENU_HEIGHT = 400

/**
 * How much of a token list a Select keeps mounted. On mobile the list lives in a
 * bottom sheet that sizes itself to its content, so it has no bounded viewport to
 * window against: the defaults below used to mount ~80 rows to open a sheet showing
 * ten of them, at over 10ms a row. The web menu has a fixed max height, so it keeps
 * the wider window.
 */
export const SELECT_LIST_VIRTUALIZATION = isMobile
  ? { initialNumToRender: 12, windowSize: 3, maxToRenderPerBatch: 8 }
  : { initialNumToRender: 15, windowSize: 10, maxToRenderPerBatch: 20 }

const getStyles = (theme: ThemeProps, themeType: ThemeType) =>
  StyleSheet.create<Style>({
    selectContainer: {
      width: '100%',
      // As far from the next field as an `Input`
      marginBottom: BLOCK_GAP
    },
    selectBorderWrapper: {
      borderRadius: getPillRadius(SELECT_SIZE_TO_HEIGHT.md),
      ...common.hidden
    },
    select: {
      width: '100%',
      ...common.hidden,
      ...flexbox.alignCenter,
      ...flexbox.directionRow
    },
    // A compact select is a filled grey pill, with no outline
    smSelect: {
      height: SELECT_SIZE_TO_HEIGHT.sm,
      borderRadius: getPillRadius(SELECT_SIZE_TO_HEIGHT.sm),
      backgroundColor: theme.fill,
      ...spacings.phSm
    },
    // A full select looks like a text field
    mdSelect: {
      height: SELECT_SIZE_TO_HEIGHT.md,
      borderRadius: getPillRadius(SELECT_SIZE_TO_HEIGHT.md),
      backgroundColor: theme.primaryBackground,
      borderWidth: INPUT_BORDER_WIDTH,
      borderColor: theme.fieldBorder,
      ...spacings.ph
    },
    menuContainer: {
      backgroundColor: theme.primaryBackground,
      ...spacings.mvMi,
      // Keeps the first and last options clear of the rounded corners
      ...spacings.pvSm,
      // The same menu as `Dropdown`
      borderRadius: DROPDOWN_BORDER_RADIUS,
      overflow: 'hidden',
      ...common.shadowSecondary,
      position: 'absolute',
      maxHeight: MAX_MENU_HEIGHT,
      ...flexbox.flex1,
      zIndex: BOTTOM_SHEET_Z_INDEX + 1
    },
    menuOption: {
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      ...(isMobile ? spacings.mvMi : {})
    },
    // 12 in from the menu's sides like its search, the corners concentric with the menu's
    dropdownMenuOption: {
      marginHorizontal: SPACING_SM,
      borderRadius: getConcentricRadius(DROPDOWN_BORDER_RADIUS, SPACING_SM)
    },
    // A round icon sits as far from the row's round end as from its top, like in the select
    menuOptionWithIcon: {
      paddingLeft: SPACING_TY
    },
    sheetMenuOption: {
      borderRadius: BORDER_RADIUS_INNER_CARD
    },
    smMenuOption: {
      height: SELECT_SIZE_TO_HEIGHT.sm,
      borderRadius: getPillRadius(SELECT_SIZE_TO_HEIGHT.sm),
      ...spacings.phTy
    },
    mdMenuOption: {
      height: SELECT_SIZE_TO_HEIGHT.md,
      borderRadius: getPillRadius(SELECT_SIZE_TO_HEIGHT.md),
      // A row: its content 16 in, on every platform
      ...spacings.ph
    },
    optionIcon: {
      width: 30,
      height: 30,
      borderRadius: 15,
      marginRight: ICON_TEXT_GAP
    }
  })

export default getStyles
