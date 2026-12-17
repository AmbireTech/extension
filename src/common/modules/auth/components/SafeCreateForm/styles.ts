import { StyleSheet, ViewStyle } from 'react-native'

import spacings from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import { BORDER_RADIUS_CARD } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

interface Style {
  card: ViewStyle
  addOwnerIcon: ViewStyle
  addOwnerDisabled: ViewStyle
}

const ADD_OWNER_ICON_SIZE = 32

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Style>({
    card: {
      borderRadius: BORDER_RADIUS_CARD,
      ...spacings.phSm,
      borderWidth: 1,
      borderColor: theme.secondaryBorder,
      backgroundColor: theme.secondaryBackground
    },
    addOwnerDisabled: {
      opacity: 0.4
    },
    addOwnerIcon: {
      ...flexbox.center,
      width: ADD_OWNER_ICON_SIZE,
      height: ADD_OWNER_ICON_SIZE,
      borderRadius: ADD_OWNER_ICON_SIZE / 2,
      backgroundColor: theme.accentTint
    }
  })

export default getStyles
