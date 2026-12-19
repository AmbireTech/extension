import { StyleSheet, ViewStyle } from 'react-native'

import spacings, { SPACING_SM } from '@common/styles/spacings'
import { getPillRadius } from '@common/styles/utils/common'

interface Style {
  container: ViewStyle
}

/** Height of the buttons and the close circle in a banner */
export const BANNER_CONTROL_HEIGHT = 30
/** The same on every side, so the buttons and the close circle in the corners are concentric */
export const BANNER_PADDING = SPACING_SM
/** The 30 controls' 15 plus the padding around them */
export const BANNER_RADIUS = getPillRadius(BANNER_CONTROL_HEIGHT) + BANNER_PADDING

const getStyles = () =>
  StyleSheet.create<Style>({
    container: {
      padding: BANNER_PADDING,
      ...spacings.mbTy,
      borderRadius: BANNER_RADIUS
    }
  })

export default getStyles
