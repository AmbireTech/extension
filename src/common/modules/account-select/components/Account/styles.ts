import { StyleSheet, TextStyle, ViewStyle } from 'react-native'

import { isWeb } from '@common/config/env'
import spacings, { SPACING_SM, SPACING_TY } from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import { getPillRadius } from '@common/styles/utils/common'

interface Style {
  accountContainer: ViewStyle
  label: TextStyle
  separator: ViewStyle
}

// One line of badges under the avatar, the label and the address, with a separator between
// them. Rows whose badges wrap are taller, which they report to the list, see `onExtraHeightChange`.
// On mobile: 2 border + 2 * 12 padding + 36 avatar + 12 + 1 separator + 12 + 20 badges. On web the
// content measures 88.4 (its text is scaled), so a row would be 114.4 and the list, which places
// rows by this height, would be off by a fraction per row: opened on a selected account, it then
// moves once the rows above render. A whole 115 makes every row exactly this tall
export const ACCOUNT_SELECT_ACCOUNT_HEIGHT = isWeb ? 115 : 107
export const ACCOUNT_SELECT_ACCOUNT_MB = SPACING_TY
/** Also the size of the icons in place of it in rows like it, see `SyncOptionRow` */
export const ACCOUNT_AVATAR_SIZE = 36
/** The card's padding, the same on every side so its corners are concentric with the 36 circles */
const ACCOUNT_CARD_PADDING = SPACING_SM
const ACCOUNT_CARD_BORDER_WIDTH = 1

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Style>({
    accountContainer: {
      padding: ACCOUNT_CARD_PADDING,
      // The avatar and the QR circle in its corners: their 18 plus the padding and the border
      borderRadius:
        getPillRadius(ACCOUNT_AVATAR_SIZE) + ACCOUNT_CARD_PADDING + ACCOUNT_CARD_BORDER_WIDTH,
      // Always there, so that marking the row as selected does not move its content
      borderWidth: ACCOUNT_CARD_BORDER_WIDTH,
      borderColor: 'transparent',
      marginBottom: ACCOUNT_SELECT_ACCOUNT_MB
    },
    label: {
      flexShrink: 1,
      ...spacings.mrTy
    },
    separator: {
      height: 1,
      backgroundColor: theme.secondaryBorder,
      // The same 12 as the card's padding, so both rows sit evenly in it
      marginVertical: ACCOUNT_CARD_PADDING
    }
  })

export default getStyles
