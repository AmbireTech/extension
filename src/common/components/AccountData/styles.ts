import { StyleSheet, ViewStyle } from 'react-native'

import { isMobile } from '@common/config/env'
import spacings from '@common/styles/spacings'
import { getPillRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

/** The account pill: 44 tall, as the dashboard header card's 34 corners are its 22 plus 12 */
export const ACCOUNT_PILL_HEIGHT = 44
export const ACCOUNT_PILL_AVATAR_SIZE = 32
const ACCOUNT_PILL_BORDER_WIDTH = 1

interface Styles {
  accountButton: ViewStyle
  accountCopyIcon: ViewStyle
}

const getStyles = () =>
  StyleSheet.create<Styles>({
    // Account
    accountButton: {
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      height: ACCOUNT_PILL_HEIGHT,
      // The avatar's circle shares the pill's corner centre
      paddingLeft:
        getPillRadius(ACCOUNT_PILL_HEIGHT) -
        ACCOUNT_PILL_AVATAR_SIZE / 2 -
        ACCOUNT_PILL_BORDER_WIDTH,
      ...(isMobile ? spacings.prTy : spacings.prSm),
      borderWidth: ACCOUNT_PILL_BORDER_WIDTH,
      borderRadius: getPillRadius(ACCOUNT_PILL_HEIGHT)
    },
    accountCopyIcon: { backgroundColor: 'transparent', borderColor: 'transparent' }
  })

export default getStyles
