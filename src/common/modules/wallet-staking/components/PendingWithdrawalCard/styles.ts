import { StyleSheet, TextStyle, ViewStyle } from 'react-native'

import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

interface Styles {
  pendingWithdrawalCard: ViewStyle
  pendingWithdrawalIcon: ViewStyle
  pendingWithdrawalText: TextStyle
  pendingWithdrawalDescription: TextStyle
  missingDetailsForm: ViewStyle
  missingDetailsInput: ViewStyle
  missingDetailsLookupText: TextStyle
}

const getStyles = () =>
  StyleSheet.create<Styles>({
    pendingWithdrawalCard: {
      ...flexbox.alignCenter,
      ...spacings.ph,
      position: 'absolute',
      top: 0,
      right: 0,
      left: 0,
      zIndex: 1
    },
    pendingWithdrawalIcon: {
      ...flexbox.center,
      ...spacings.mbSm
    },
    pendingWithdrawalText: {
      ...spacings.mbTy,
      textAlign: 'center'
    },
    pendingWithdrawalDescription: {
      ...spacings.mt,
      maxWidth: 460,
      lineHeight: 20,
      textAlign: 'center'
    },
    missingDetailsForm: {
      ...spacings.mt,
      width: '100%',
      maxWidth: 460
    },
    missingDetailsInput: {
      ...spacings.mbTy
    },
    missingDetailsLookupText: {
      ...spacings.mtSm,
      textAlign: 'center'
    }
  })

export default getStyles
