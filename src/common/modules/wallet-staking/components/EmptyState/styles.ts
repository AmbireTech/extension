import { StyleSheet, TextStyle, ViewStyle } from 'react-native'

import spacings, { SPACING_SM } from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import { getPillRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

interface Styles {
  emptyState: ViewStyle
  emptyIcon: ViewStyle
  emptyText: TextStyle
  buyWalletWrapper: ViewStyle
  buyWalletButton: ViewStyle
}

const BUY_WALLET_BUTTON_HEIGHT = 48
/** The button sits 12 in plus the 1px border, so the wrapper's corners are concentric with it */
export const BUY_WALLET_WRAPPER_RADIUS = getPillRadius(BUY_WALLET_BUTTON_HEIGHT) + SPACING_SM + 1

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Styles>({
    emptyState: {
      ...flexbox.alignCenter,
      ...spacings.phMd
    },
    emptyIcon: {
      ...flexbox.center,
      ...spacings.mbLg,
      width: 78,
      height: 78,
      borderRadius: 44,
      backgroundColor: theme.infoBackground
    },
    emptyText: {
      ...spacings.mbXl,
      maxWidth: 480,
      lineHeight: 28,
      textAlign: 'center'
    },
    buyWalletWrapper: {
      ...spacings.phSm,
      ...spacings.pvSm,
      width: 170,
      borderRadius: BUY_WALLET_WRAPPER_RADIUS,
      borderWidth: 1,
      borderColor: theme.primaryBorder,
      backgroundColor: theme.secondaryBackground
    },
    buyWalletButton: {
      ...spacings.mb0,
      height: BUY_WALLET_BUTTON_HEIGHT,
      borderRadius: getPillRadius(BUY_WALLET_BUTTON_HEIGHT)
    }
  })

export default getStyles
