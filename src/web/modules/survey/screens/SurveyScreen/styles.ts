import { StyleSheet, ViewStyle } from 'react-native'

import spacings from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import { BORDER_RADIUS_INNER_CARD } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

interface Style {
  selectItem: ViewStyle
  radio: ViewStyle
  radioSelectedInner: ViewStyle
}

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Style>({
    selectItem: {
      ...spacings.pvMi,
      ...spacings.phTy,
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      borderRadius: BORDER_RADIUS_INNER_CARD
    },
    radio: {
      width: 20,
      height: 20,
      borderRadius: 50,
      borderWidth: 2,
      ...flexbox.alignCenter,
      ...flexbox.justifyCenter,
      ...spacings.mrTy,
      borderColor: theme.tertiaryBorder
    },

    radioSelectedInner: {
      backgroundColor: theme.successDecorative,
      width: 12,
      height: 12,
      borderRadius: 50
    }
  })

export default getStyles
