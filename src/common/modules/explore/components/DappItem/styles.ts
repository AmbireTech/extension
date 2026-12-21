import { StyleSheet, ViewStyle } from 'react-native'

import spacings from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import { BORDER_RADIUS_CARD } from '@common/styles/utils/common'

interface Style {
  dappItemWrapper: ViewStyle
  container: ViewStyle
  fallbackWrapper: ViewStyle
}

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Style>({
    fallbackWrapper: {
      width: 30,
      height: 30,
      // @ts-ignore
      borderRadius: '50%',
      backgroundColor: theme.primaryAccent,
      alignItems: 'center',
      justifyContent: 'center'
    },
    dappItemWrapper: {
      flex: 1,
      ...spacings.mbTy
    },
    container: {
      width: '100%',
      height: '100%',
      borderRadius: BORDER_RADIUS_CARD,
      ...spacings.phSm,
      ...spacings.pvSm
    }
  })

export default getStyles
