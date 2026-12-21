import { StyleSheet, ViewStyle } from 'react-native'

import spacings, { ROW_MIN_HEIGHT, SPACING_SM } from '@common/styles/spacings'
import { BORDER_RADIUS_INNER_CARD } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

/** Height of the settings search input */
export const SETTINGS_SEARCH_INPUT_HEIGHT = 40

interface Style {
  input: ViewStyle
  result: ViewStyle
}

const getStyles = () =>
  StyleSheet.create<Style>({
    input: {
      marginBottom: SPACING_SM
    },
    // A row, like the menu rows that the results replace
    result: {
      ...spacings.ph,
      ...spacings.pvSm,
      ...flexbox.alignCenter,
      minHeight: ROW_MIN_HEIGHT,
      // The same as the settings links that the results replace
      borderRadius: BORDER_RADIUS_INNER_CARD
    }
  })

export default getStyles
