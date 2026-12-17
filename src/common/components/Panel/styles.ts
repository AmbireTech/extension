import { StyleSheet, ViewStyle } from 'react-native'

import spacings from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import common from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

/** A card that holds cards, rows and pills in its corners. One inside it is 16 */
export const PANEL_RADIUS = 24

interface Style {
  container: ViewStyle
  onboardingContainer: ViewStyle
  innerContainer: ViewStyle
  progress: ViewStyle
}

const getStyles = (theme: ThemeProps) => {
  return StyleSheet.create<Style>({
    container: {
      borderRadius: PANEL_RADIUS,
      backgroundColor: theme.primaryBackground
    },
    // Overridden when type === 'onboarding'
    onboardingContainer: {
      borderRadius: PANEL_RADIUS,
      backgroundColor: theme.primaryBackground,
      ...common.shadowTertiary,
      shadowColor: theme.neutral400,
      ...flexbox.alignSelfCenter,
      minHeight: 486,
      overflow: 'hidden',
      ...spacings.mbMd,
      borderWidth: 1,
      borderColor: theme.neutral100
    },
    innerContainer: {
      ...flexbox.alignSelfCenter,
      ...flexbox.flex1
    },
    progress: {
      ...flexbox.flex1,
      height: 4
    }
  })
}

export default getStyles
