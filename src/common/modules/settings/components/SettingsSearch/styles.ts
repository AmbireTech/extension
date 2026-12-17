import { StyleSheet, ViewStyle } from 'react-native'

import spacings, { SPACING_SM } from '@common/styles/spacings'
import { BORDER_RADIUS_INNER_CARD } from '@common/styles/utils/common'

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
    result: {
      ...spacings.phSm,
      ...spacings.pvTy,
      // The same as the settings links that the results replace
      borderRadius: BORDER_RADIUS_INNER_CARD
    }
  })

export default getStyles
