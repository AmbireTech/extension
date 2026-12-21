import { StyleSheet, ViewStyle } from 'react-native'

import spacings from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import { getPillRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

// About the 16 line of the 12 label + 8 above and below
const TAB_HEIGHT = 32

interface Style {
  container: ViewStyle
  tab: ViewStyle
  selectedTab: ViewStyle
}

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Style>({
    container: {
      // The grey track of a segmented control, like the dashboard's
      backgroundColor: theme.fill,
      borderColor: 'transparent',
      // Concentric with the tabs, 2 in behind the border
      borderRadius: getPillRadius(TAB_HEIGHT) + 2,
      borderWidth: 2,
      ...flexbox.directionRow,
      marginHorizontal: 'auto',
      ...spacings.mbXl
    },
    tab: {
      borderRadius: getPillRadius(TAB_HEIGHT),
      ...flexbox.alignCenter,
      ...spacings.pvTy,
      minWidth: 196
    },
    selectedTab: {
      backgroundColor: theme.primaryBackground
    }
  })

export default getStyles
