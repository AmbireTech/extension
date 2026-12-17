import { StyleSheet, ViewStyle } from 'react-native'

import { isMobile } from '@common/config/env'
import spacings from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import common, { BORDER_RADIUS_CARD, BORDER_RADIUS_INNER_CARD } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

interface Styles {
  container: ViewStyle
  content: ViewStyle
  contentHeader: ViewStyle
  contentBody: ViewStyle
  securityChecksContainer: ViewStyle
}

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Styles>({
    container: isMobile
      ? {
          ...flexbox.flex1
        }
      : {
          ...flexbox.alignCenter,
          marginHorizontal: 'auto',
          ...flexbox.flex1,
          maxWidth: 480,
          width: '100%'
        },
    content: {
      ...common.fullWidth,
      borderRadius: BORDER_RADIUS_CARD,
      overflow: 'hidden'
    },
    contentHeader: isMobile
      ? {}
      : {
          ...flexbox.flex1,
          ...flexbox.alignCenter
        },
    contentBody: {
      backgroundColor: theme.secondaryBackground
    },
    securityChecksContainer: {
      backgroundColor: theme.primaryBackground,
      borderRadius: BORDER_RADIUS_INNER_CARD,
      ...spacings.phSm,
      ...spacings.pvTy
    }
  })

export default getStyles
