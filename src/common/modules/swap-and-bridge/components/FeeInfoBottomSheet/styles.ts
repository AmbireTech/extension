import { StyleSheet, TextStyle, ViewStyle } from 'react-native'

import { ThemeProps } from '@common/styles/themeConfig'
import { BORDER_RADIUS_CARD, BORDER_RADIUS_NOTICE } from '@common/styles/utils/common'

interface Styles {
  centeredText: TextStyle
  rightAlignedText: TextStyle
  tierCard: ViewStyle
  currentTierCard: ViewStyle
  currentMaximumTierCard: ViewStyle
  tierDetails: ViewStyle
  currentTierBadge: ViewStyle
  currentTierBadgeText: TextStyle
  stakeButton: ViewStyle
  actionButtonText: TextStyle
  feeExemption: ViewStyle
}

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Styles>({
    centeredText: {
      textAlign: 'center'
    },
    rightAlignedText: {
      textAlign: 'right'
    },
    tierCard: {
      borderRadius: BORDER_RADIUS_CARD,
      backgroundColor: theme.secondaryBackground
    },
    currentTierCard: {
      backgroundColor: theme.secondaryBackground,
      borderColor: theme.tertiaryBorder,
      borderWidth: 1
    },
    currentMaximumTierCard: {
      borderColor: theme.successText,
      borderWidth: 1
    },
    tierDetails: {
      minWidth: 0
    },
    currentTierBadge: {
      backgroundColor: theme.neutral800
    },
    currentTierBadgeText: {
      color: theme.primaryBackground,
      fontSize: 11
    },
    stakeButton: {
      width: 'auto',
      paddingLeft: 24,
      paddingRight: 24,
      height: 52
    },
    actionButtonText: {
      fontSize: 16
    },
    feeExemption: {
      borderRadius: BORDER_RADIUS_NOTICE,
      backgroundColor: theme.successBackground,
      borderColor: theme.successDecorative,
      borderWidth: 1
    }
  })

export default getStyles
