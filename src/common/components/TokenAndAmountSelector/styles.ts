import { StyleSheet } from 'react-native'

import { CARET_ROOM } from '@common/components/AmountInput/styles'
import { TEXT_TYPES } from '@common/components/Text'
import { isWeb } from '@common/config/env'
import { SWITCH_TOKENS_BUTTON_OVERHANG } from '@common/modules/swap-and-bridge/components/SwitchTokensButton/styles'
import spacings, { SPACING_SM } from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import { BORDER_RADIUS_CARD, getConcentricRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

/** The height of the note under the amount: one caption line (see `SendToken`). */
const AMOUNT_NOTE_HEIGHT = TEXT_TYPES.caption.lineHeight
/** How far the note reaches up into the amount row, into the empty room under the amount, which
 * is centred in the taller select beside it. */
const AMOUNT_NOTE_OVERLAP = 8

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create({
    // A ring in the panel's own colour (`ItemPanel`'s) until there is an error, so the panel
    // doesn't resize for one
    outerContainer: {
      borderWidth: 2,
      borderRadius: BORDER_RADIUS_CARD,
      borderColor: theme.primaryBackground,
      overflow: 'hidden'
    },
    outerContainerError: {
      borderColor: theme.errorBackground
    },
    container: {
      // Concentric with the outer container, 2 in from its edges (its ring)
      borderRadius: getConcentricRadius(BORDER_RADIUS_CARD, 2),
      ...spacings.pvSm,
      ...spacings.prSm
    },
    containerError: {
      borderWidth: 1,
      borderColor: theme.errorDecorative
    },
    message: {
      ...spacings.mlMi,
      ...spacings.mtMi
    },
    balanceRow: {
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      ...flexbox.justifySpaceBetween,
      // Sits right on top of the select below it, the way a field's own label would
      ...spacings.mbMi,
      minHeight: 24
    },
    labelAndBalance: {
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      flexShrink: 1,
      minWidth: 0
    },
    switchAmountFieldMode: {
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      ...flexbox.justifyEnd,
      ...spacings.mlTy,
      flexShrink: 1,
      minWidth: 0
    },
    switchAmountFieldModeValue: {
      ...spacings.mrTy,
      flexShrink: 1
    },
    switchAmountFieldModeIcon: {
      ...flexbox.center,
      width: 20,
      height: 20,
      borderRadius: 10
    },
    tokenRow: {
      ...flexbox.flex1,
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      // On the web the gap comes from the amount column's own padding, because the select reaches
      // past the middle of the row and a gap here would push the amount out of the panel
      columnGap: isWeb ? 0 : SPACING_SM
    },
    tokenRowEven: {
      columnGap: SPACING_SM
    },
    // Above the slider row, whose top padding the note runs over and would otherwise take its hover
    // and presses (the tooltip)
    tokenRowWithAmountNote: {
      zIndex: 1
    },
    // The select ends on the right edge of the switch tokens button, which sits half its width past
    // the middle of the panel. This column gives up exactly that much through a negative margin, so
    // the select's column - a plain flex1 taking whatever is left of the row - reaches it. A select
    // is `width: 100%` of its column (see Select's styles), so it has to be the column that grows.
    amountColumn: {
      width: '50%',
      marginLeft: -SWITCH_TOKENS_BUTTON_OVERHANG,
      // Takes the content back off the select the margin above ran the column under, and adds the
      // gap the row itself no longer carries
      paddingLeft: SWITCH_TOKENS_BUTTON_OVERHANG + SPACING_SM
    },
    // On native the select keeps the wider part of the row, and the amount lines up at its end
    nativeAmountColumn: {
      ...flexbox.flex1,
      maxWidth: '40%'
    },
    // An even split: the amount gets the same width as the token beside it
    evenAmountColumn: {
      ...flexbox.flex1
    },
    // The amount and whatever the caller shows beside it
    amount: {
      ...flexbox.flex1,
      ...flexbox.directionRow,
      ...flexbox.alignCenter
    },
    amountAccessory: { ...spacings.mlSm },
    // Right under the amount, partly in the room the taller select leaves under it. As wide as the
    // amount column at most (see `amountColumn` and `nativeAmountColumn`), so a long note
    // ellipsizes instead of running under the select. Ends where the amount does, which on the web
    // leaves room for the caret after it
    amountNote: {
      position: 'absolute',
      top: '100%',
      right: isWeb ? CARET_ROOM : 0,
      marginTop: -AMOUNT_NOTE_OVERLAP,
      maxWidth: isWeb ? '50%' : '40%',
      ...flexbox.alignEnd
    },
    // The mirror of the above, for a column that hangs off the right edge of the row: it starts on
    // the same line the select column ends on. Padding is enough here, because it shrinks a
    // `width: 100%` select rather than having to grow one.
    networkColumn: {
      width: '50%',
      paddingLeft: SWITCH_TOKENS_BUTTON_OVERHANG
    },
    sliderRow: {
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      ...spacings.ptSm
    },
    // The usual gap plus the part of the note that sticks out of the amount row (see `amountNote`)
    sliderRowUnderAmountNote: {
      paddingTop: SPACING_SM + AMOUNT_NOTE_HEIGHT - AMOUNT_NOTE_OVERLAP
    },
    maxButton: { ...spacings.mlSm }
  })

export default getStyles
