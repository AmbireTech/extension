import { ViewStyle } from 'react-native'

import { isAndroid, isiOS } from '@common/config/env'
import { BUTTON_HEIGHT } from '@common/components/Button/styles'
import spacings, { SPACING_SM } from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import { getPillRadius } from '@common/styles/utils/common'

// The pinned footer of a request sheet: concentric with the 50 buttons 12 in (25 + 12)
const FOOTER_TOP_RADIUS = getPillRadius(BUTTON_HEIGHT) + SPACING_SM

/**
 * The mobile footer that holds the network fee and the sign buttons: a card with rounded top
 * corners and a purple line along its top edge, over the transaction details above it.
 */
const getFeeFooterContainerStyle = (theme: ThemeProps): ViewStyle => ({
  borderTopStartRadius: FOOTER_TOP_RADIUS,
  borderTopEndRadius: FOOTER_TOP_RADIUS,
  ...(isiOS && {
    shadowOffset: { width: 0, height: -2 },
    shadowColor: theme.primaryAccent,
    shadowOpacity: 1,
    shadowRadius: 0
  }),
  ...(isAndroid && {
    borderTopWidth: 2,
    borderLeftWidth: 2,
    borderRightWidth: 2,
    borderColor: theme.primaryAccent,
    marginHorizontal: -2
  }),
  backgroundColor: theme.primaryBackground,
  ...spacings.phSm,
  ...spacings.ptSm
})

export default getFeeFooterContainerStyle
