import { StyleSheet, ViewStyle } from 'react-native'

import { INPUT_WRAPPER_HEIGHT } from '@common/components/Input/styles'
import spacings, { SPACING_SM } from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import { getPillRadius } from '@common/styles/utils/common'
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
      // The first owner field sits in the top-left corner, 12 in, like the approvals stepper
      borderRadius: getPillRadius(INPUT_WRAPPER_HEIGHT) + SPACING_SM,
      ...spacings.phSm,
      ...spacings.ptSm,
      backgroundColor: theme.primaryBackground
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
