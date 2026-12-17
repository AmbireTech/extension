import { StyleSheet, ViewStyle } from 'react-native'

import { BUTTON_HEIGHT } from '@common/components/Button/styles'
import { SPACING_SM } from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import { getPillRadius } from '@common/styles/utils/common'

// The pinned footer of a request sheet: concentric with the 50 buttons 12 in (25 + 12)
const FOOTER_TOP_RADIUS = getPillRadius(BUTTON_HEIGHT) + SPACING_SM

interface Style {
  compactFooterContainer: ViewStyle
}

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Style>({
    // Mirrors the mobile SignMessageScreen footer (the iOS variant - a top-only accent line), but on
    // secondaryBackground so the secondary Reject button (primaryBackground) stays visible.
    // No padding here: ActionFooter already adds it
    compactFooterContainer: {
      borderTopStartRadius: FOOTER_TOP_RADIUS,
      borderTopEndRadius: FOOTER_TOP_RADIUS,
      shadowOffset: { width: 0, height: -2 },
      shadowColor: theme.primaryAccent,
      shadowOpacity: 1,
      shadowRadius: 0,
      backgroundColor: theme.secondaryBackground
    }
  })

export default getStyles
