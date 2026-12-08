import { StyleSheet, ViewStyle } from 'react-native'

import { isMobile } from '@common/config/env'
import spacings from '@common/styles/spacings'
import commonStyles from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

// As tall as the banner's buttons, so the close button lines up with them
const CLOSE_BUTTON_SIZE = 30

interface Style {
  container: ViewStyle
  closeButton: ViewStyle
  closeButtonTint: ViewStyle
}

const getStyles = () =>
  StyleSheet.create<Style>({
    container: {
      ...(isMobile ? spacings.phTy : spacings.phSm),
      ...(isMobile ? spacings.pbTy : spacings.pbSm),
      ...spacings.ptTy,
      ...spacings.mbTy,
      ...commonStyles.borderRadiusPrimary
    },
    // The circle of the header buttons, smaller, and filled by `closeButtonTint`
    closeButton: {
      ...flexbox.center,
      width: CLOSE_BUTTON_SIZE,
      height: CLOSE_BUTTON_SIZE,
      borderRadius: CLOSE_BUTTON_SIZE / 2,
      overflow: 'hidden'
    },
    // Takes the banner's colour, faded so the X stays readable on it
    closeButtonTint: {
      opacity: 0.15
    }
  })

export default getStyles
