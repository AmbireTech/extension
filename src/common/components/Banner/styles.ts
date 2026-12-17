import { StyleSheet, ViewStyle } from 'react-native'

import { isMobile } from '@common/config/env'
import spacings from '@common/styles/spacings'
import { BORDER_RADIUS_NOTICE } from '@common/styles/utils/common'

interface Style {
  container: ViewStyle
}

const getStyles = () =>
  StyleSheet.create<Style>({
    container: {
      ...(isMobile ? spacings.phTy : spacings.phSm),
      ...(isMobile ? spacings.pbTy : spacings.pbSm),
      ...spacings.ptTy,
      ...spacings.mbTy,
      borderRadius: BORDER_RADIUS_NOTICE
    }
  })

export default getStyles
