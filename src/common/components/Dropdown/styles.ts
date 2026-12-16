import { StyleSheet, ViewStyle } from 'react-native'

import { ICON_BUTTON_SIZES } from '@common/components/IconButton'
import { isMobile } from '@common/config/env'
import spacings from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import common, { POPOVER_BACKDROP_OPACITY } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

interface Style {
  button: ViewStyle
  dropdown: ViewStyle
  backdrop: ViewStyle
  item: ViewStyle
}

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Style>({
    // The grey circle of the icon buttons, which ends a row
    button: {
      width: ICON_BUTTON_SIZES.large,
      height: ICON_BUTTON_SIZES.large,
      borderRadius: ICON_BUTTON_SIZES.large / 2,
      backgroundColor: theme.hoverBackground,
      position: 'relative',
      ...flexbox.justifyCenter,
      ...flexbox.alignCenter
    },
    dropdown: {
      position: 'absolute',
      backgroundColor: theme.secondaryBackground,
      minWidth: 160,
      ...common.shadowSecondary,
      ...common.borderRadiusPrimary,
      ...(isMobile ? { shadowColor: theme.neutral400 } : {}),
      ...(isMobile ? { shadowOffset: { width: 0, height: 1 } } : {}),
      ...(isMobile ? { shadowOpacity: 1 } : {}),
      ...(isMobile ? { shadowRadius: 8 } : {})
    },
    backdrop: {
      ...StyleSheet.absoluteFill,
      backgroundColor: theme.backdrop,
      opacity: POPOVER_BACKDROP_OPACITY
    },
    item: {
      ...spacings.phSm,
      ...common.borderRadiusPrimary,
      height: 40,
      ...flexbox.justifyCenter
    }
  })

export default getStyles
