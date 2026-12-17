import { StyleSheet, ViewStyle } from 'react-native'

import spacings, { SPACING_SM } from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import { BORDER_RADIUS_CARD } from '@common/styles/utils/common'

interface Style {
  container: ViewStyle
}

/** The card's padding, which the corner thumbnails' radius follows */
export const COLLECTION_CARD_PADDING = SPACING_SM

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Style>({
    container: {
      backgroundColor: theme.secondaryBackground,
      borderRadius: BORDER_RADIUS_CARD,
      // The same on every side, so the corner thumbnails are concentric with the card
      padding: COLLECTION_CARD_PADDING,
      ...spacings.mbTy
    }
  })

export default getStyles
