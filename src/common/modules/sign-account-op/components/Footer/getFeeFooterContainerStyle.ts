import { ViewStyle } from 'react-native'

import { isAndroid, isiOS } from '@common/config/env'
import { BUTTON_HEIGHT } from '@common/components/Button/styles'
import spacings, { SPACING_SM } from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import { getPillRadius } from '@common/styles/utils/common'

// The pinned footer of a request sheet: concentric with the 50 buttons 12 in (25 + 12)
const FOOTER_TOP_RADIUS = getPillRadius(BUTTON_HEIGHT) + SPACING_SM

/**
 * The layout's `footerStyle` for a request sheet's footer, which pads itself down to the
 * sheet's bottom edge (see `bottomInset` below)
 */
export const REQUEST_FOOTER_LAYOUT_STYLE: ViewStyle = {
  ...spacings.ph0,
  ...spacings.pt0,
  ...spacings.pb0
}

/**
 * The mobile footer of a request sheet, like the one holding the network fee and the sign
 * buttons: a card with rounded top corners and a purple line along its top edge, over the
 * content above it. Given the screen's bottom safe area inset, it runs down to the sheet's edge.
 */
const getFeeFooterContainerStyle = (theme: ThemeProps, bottomInset?: number): ViewStyle => ({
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
  ...spacings.ptSm,
  ...(bottomInset !== undefined && { paddingBottom: bottomInset || SPACING_SM })
})

export default getFeeFooterContainerStyle
