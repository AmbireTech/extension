import { StyleSheet, ViewStyle } from 'react-native'

import spacings, { SPACING_TY } from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

interface Styles {
  sheetButtonsContainer: ViewStyle
}

const getStyles = () =>
  StyleSheet.create<Styles>({
    // Full width, 24 below the text, with the gap of buttons side by side
    sheetButtonsContainer: {
      ...flexbox.directionRow,
      ...spacings.ptLg,
      gap: SPACING_TY
    }
  })

export default getStyles
