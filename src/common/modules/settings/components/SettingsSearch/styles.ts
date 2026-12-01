import { StyleSheet, ViewStyle } from 'react-native'

import spacings, { SPACING_SM } from '@common/styles/spacings'
import common from '@common/styles/utils/common'

/** Height of the settings search input */
export const SETTINGS_SEARCH_INPUT_HEIGHT = 40

interface Style {
  input: ViewStyle
  result: ViewStyle
}

const getStyles = () =>
  StyleSheet.create<Style>({
    input: {
      marginBottom: SPACING_SM
    },
    result: {
      ...spacings.phSm,
      ...spacings.pvTy,
      ...common.borderRadiusPrimary
    }
  })

export default getStyles
