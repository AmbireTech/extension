import { StyleSheet, ViewStyle } from 'react-native'

import { isWeb } from '@common/config/env'
import spacings from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import common, { BORDER_RADIUS_CARD } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

type Style = {
  containerInnerWrapper: ViewStyle
  content: ViewStyle
  descriptionTextWrapper: ViewStyle
  buttonWrapper: ViewStyle
  overlay: ViewStyle
  iconWrapper: ViewStyle
  bulletWrapper: ViewStyle
}

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Style>({
    containerInnerWrapper: {
      maxHeight: isWeb ? 600 : 'auto'
    },
    content: {
      borderRadius: BORDER_RADIUS_CARD,
      width: '100%'
    },
    descriptionTextWrapper: {
      ...flexbox.directionRow,
      ...flexbox.justifySpaceBetween,
      ...flexbox.alignCenter,
      backgroundColor: theme.primaryBackground,
      borderWidth: 1,
      borderRadius: BORDER_RADIUS_CARD,
      ...spacings.pv,
      ...spacings.ph,
      ...spacings.mbXl
    },
    overlay: {
      ...StyleSheet.absoluteFill,
      backgroundColor: theme.primaryBackground,
      opacity: 0.5,
      zIndex: 1
    },
    buttonWrapper: { ...flexbox.directionRow, ...flexbox.alignSelfEnd },
    iconWrapper: {
      ...flexbox.directionRow,
      ...flexbox.justifyCenter,
      ...flexbox.alignCenter
    },
    bulletWrapper: {
      maxWidth: isWeb ? 422 : 'auto',
      ...spacings.pvSm,
      ...spacings.ph,
      ...spacings.mt,
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      borderRadius: BORDER_RADIUS_CARD,
      ...(isWeb ? common.shadowPrimary : {}),
      backgroundColor: theme.primaryBackground
    }
  })

export default getStyles
