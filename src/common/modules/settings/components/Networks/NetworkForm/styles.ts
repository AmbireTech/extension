import { StyleSheet, ViewStyle } from 'react-native'

import { isMobile } from '@common/config/env'
import spacings from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import { BORDER_RADIUS_CARD } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

interface Style {
  rpcUrlsContainer: ViewStyle
  selectRpcItem: ViewStyle
  selectRpcItemBorder: ViewStyle
  radio: ViewStyle
  radioSelectedInner: ViewStyle
}

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Style>({
    rpcUrlsContainer: {
      backgroundColor: theme.secondaryBackground,
      borderRadius: BORDER_RADIUS_CARD,
      maxHeight: isMobile ? 200 : 110,
      ...(isMobile ? spacings.mbSm : spacings.mb),
      // The rows reach the edges, so their hover stays inside the corners
      overflow: 'hidden'
    },
    // A row of the card: its content 16 in
    selectRpcItem: {
      ...spacings.pvSm,
      ...spacings.ph,
      ...flexbox.directionRow,
      ...flexbox.alignCenter
    },
    selectRpcItemBorder: {
      borderBottomWidth: 1,
      borderBottomColor: theme.secondaryBackground
    },
    radio: {
      width: 16,
      height: 16,
      borderRadius: 50,
      borderWidth: 2,
      ...flexbox.alignCenter,
      ...flexbox.justifyCenter,
      ...spacings.mrSm,
      borderColor: theme.successDecorative
    },

    radioSelectedInner: {
      backgroundColor: theme.successDecorative,
      width: 8,
      height: 8,
      borderRadius: 50
    }
  })

export default getStyles
