import { StyleSheet, TextStyle, ViewStyle } from 'react-native'

import spacings, { SPACING, SPACING_SM } from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import { BORDER_RADIUS_CARD, getConcentricRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

interface Styles {
  detailsCard: ViewStyle
  feePreviewRow: ViewStyle
  feePreviewLabel: ViewStyle
  feeDetailsButton: ViewStyle
  feePreviewValues: ViewStyle
  feePreviewOldFee: TextStyle
  cardDetails: ViewStyle
}

const getStyles = (theme: ThemeProps) =>
  StyleSheet.create<Styles>({
    detailsCard: {
      ...spacings.phSm,
      ...spacings.pvSm,
      ...spacings.mbLg,
      rowGap: SPACING_SM,
      backgroundColor: theme.secondaryBackground,
      borderRadius: BORDER_RADIUS_CARD
    },
    feePreviewRow: {
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      ...flexbox.justifySpaceBetween,
      ...spacings.phSm,
      ...spacings.ptSm,
      ...spacings.pbSm,
      // At the top of the details card, 12 in from its edges
      borderRadius: getConcentricRadius(BORDER_RADIUS_CARD, SPACING_SM),
      backgroundColor: theme.tertiaryBackground
    },
    feePreviewLabel: {
      ...flexbox.alignStart
    },
    feeDetailsButton: {
      ...spacings.mtTy,
      ...spacings.mb0,
      // The tiny button vertical padding leaves less space than the text line height,
      // which pushes the text off the vertical center
      ...spacings.pv0,
      height: 24,
      borderColor: theme.primaryAccent
    },
    feePreviewValues: {
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      columnGap: SPACING / 2
    },
    feePreviewOldFee: {
      textDecorationLine: 'line-through'
    },
    cardDetails: {
      rowGap: SPACING_SM
    }
  })

export default getStyles
