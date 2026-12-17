import { StyleSheet, ViewStyle } from 'react-native'

import spacings, { SPACING_TY } from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

interface Styles {
  hero: ViewStyle
  sheetButtonsContainer: ViewStyle
}

const HERO_SIZE = 88
/** The icon inside the hero circle of a sheet, at half the circle's size. */
export const HERO_ICON_SIZE = HERO_SIZE / 2

const getStyles = () =>
  StyleSheet.create<Styles>({
    // The same hero circle as the notifications sheet
    hero: {
      width: HERO_SIZE,
      height: HERO_SIZE,
      borderRadius: HERO_SIZE / 2,
      alignSelf: 'center',
      ...flexbox.center,
      ...spacings.mbXl
    },
    // Full width, 24 below the text, with the gap of buttons side by side
    sheetButtonsContainer: {
      ...flexbox.directionRow,
      ...spacings.ptLg,
      gap: SPACING_TY
    }
  })

export default getStyles
