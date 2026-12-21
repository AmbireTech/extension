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
// The list places its rows by this height, so a row taller by even a fraction moves a list opened
// on a selected account once the rows above it render. Rows are at least this tall, so a whole
// number at or above what the content measures makes every row exactly this tall: 88.4 on web
// (measured while its text was 2px bigger), so 115, and up to 84 on iOS, so 110
export const ACCOUNT_SELECT_ACCOUNT_HEIGHT = isWeb ? 115 : 110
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
      backgroundColor: theme.separator,
      // The same 12 as the card's padding, so both rows sit evenly in it
      marginVertical: ACCOUNT_CARD_PADDING
    }
  })

export default getStyles
