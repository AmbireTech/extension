import { StyleSheet, ViewStyle } from 'react-native'

import spacings, { SPACING_SM } from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import common from '@common/styles/utils/common'

/** Height of the settings search input */
export const SETTINGS_SEARCH_INPUT_HEIGHT = 40
const SETTINGS_SEARCH_INPUT_MARGIN_BOTTOM = SPACING_SM
const SETTINGS_SEARCH_DROPDOWN_MAX_HEIGHT = 320
// Above the links that the dropdown covers
const SETTINGS_SEARCH_DROPDOWN_Z_INDEX = 10

interface Style {
  container: ViewStyle
  input: ViewStyle
  dropdown: ViewStyle
  dropdownScroll: ViewStyle
  result: ViewStyle
}

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Style>({
    container: {
      position: 'relative'
    },
    input: {
      marginBottom: SETTINGS_SEARCH_INPUT_MARGIN_BOTTOM
    },
    dropdown: {
      position: 'absolute',
      left: 0,
      right: 0,
      top: SETTINGS_SEARCH_INPUT_HEIGHT + SETTINGS_SEARCH_INPUT_MARGIN_BOTTOM,
      zIndex: SETTINGS_SEARCH_DROPDOWN_Z_INDEX,
      backgroundColor: theme.primaryBackground,
      borderWidth: 1,
      borderColor: theme.secondaryBorder,
      overflow: 'hidden',
      ...common.borderRadiusPrimary,
      ...common.shadowSecondary
    },
    dropdownScroll: {
      maxHeight: SETTINGS_SEARCH_DROPDOWN_MAX_HEIGHT
    },
    result: {
      ...spacings.phSm,
      ...spacings.pvTy
    }
  })

export default getStyles
