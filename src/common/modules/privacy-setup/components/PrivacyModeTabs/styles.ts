import { StyleSheet, ViewStyle } from 'react-native'

import spacings from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import common from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

interface Style {
  container: ViewStyle
  tab: ViewStyle
  selectedTab: ViewStyle
}

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Style>({
    container: {
      ...flexbox.directionRow,
      ...common.borderRadiusPrimary,
      padding: 3,
      backgroundColor: theme.tertiaryBackground
    },
    tab: {
      ...flexbox.flex1,
      ...flexbox.center,
      ...spacings.pvTy,
      ...spacings.phMi,
      borderRadius: 10
    },
    selectedTab: {
      backgroundColor: theme.primaryBackground
    }
  })

export default getStyles
