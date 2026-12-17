import { StyleSheet, ViewStyle } from 'react-native'

import spacings, { SPACING_MI, SPACING_TY } from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import { getPillRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

interface Style {
  container: ViewStyle
  tab: ViewStyle
  activeTab: ViewStyle
  disabledTab: ViewStyle
}

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Style>({
    // The search above has no margin of its own, so the tabs keep their distance from it. The
    // distance to the list is a margin too: padding on the list would scroll the rows up to the tabs.
    // No side padding, so the first tab lines up with the list's left edge
    container: {
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      ...spacings.mtSm,
      ...spacings.mbSm,
      columnGap: SPACING_TY
    },
    tab: {
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      // The icon has its own inset, so 8 before it looks like the 12 after the label
      ...spacings.plTy,
      ...spacings.prSm,
      ...spacings.pvMi,
      columnGap: SPACING_MI,
      // 32 tall: the 24 icon and 4 above and below it
      borderRadius: getPillRadius(32)
    },
    activeTab: {
      backgroundColor: theme.secondaryBackground
    },
    disabledTab: {
      opacity: 0.5
    }
  })

export default getStyles
