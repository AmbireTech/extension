import type { ViewStyle } from 'react-native'
import { StyleSheet } from 'react-native'

import spacings, { SPACING_TY } from '@common/styles/spacings'
import { getPillRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

import type { ThemeProps } from '@common/styles/themeConfig'

interface Styles {
  transactionCard: ViewStyle
  transactionCardSender: ViewStyle
  transactionCardCall: ViewStyle
  transactionCardDivider: ViewStyle
  transactionCardActions: ViewStyle
  transactionCardActionsRow: ViewStyle
}

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Styles>({
    // Same look as a single CompactHumanizedCalls item, extended to hold the actions
    transactionCard: {
      // Concentric with the 36 small buttons 8 in from its bottom corners (18 + 8)
      borderRadius: getPillRadius(36) + SPACING_TY,
      overflow: 'hidden',
      // A card inside the sheet, so grey
      backgroundColor: theme.secondaryBackground
    },
    transactionCardSender: {
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      ...spacings.phTy,
      ...spacings.ptTy
    },
    // The card already has the background, so the call inside it must not add another one
    transactionCardCall: {
      backgroundColor: 'transparent'
    },
    transactionCardDivider: {
      height: 1,
      ...spacings.mhTy,
      backgroundColor: theme.separator
    },
    transactionCardActions: {
      ...spacings.phTy,
      ...spacings.pvTy
    },
    transactionCardActionsRow: {
      ...flexbox.directionRow,
      ...flexbox.alignCenter
    }
  })

export default getStyles
