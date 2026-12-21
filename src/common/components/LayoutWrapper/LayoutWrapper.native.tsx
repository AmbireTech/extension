import React, { FC } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { SPACING_SM, SPACING_TY } from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

import { LayoutWrapperProps } from './types'

const LayoutWrapper: FC<LayoutWrapperProps> = ({ children, backgroundStyle = {}, style = {} }) => {
  const insets = useSafeAreaInsets()

  return (
    <View
      style={[
        flexbox.flex1,
        {
          // The header's ‹ circle sits 8 under the status bar, as on every screen
          paddingTop: insets.top + SPACING_TY,
          paddingBottom: insets.bottom || SPACING_SM
        },
        backgroundStyle
      ]}
    >
      {children}
    </View>
  )
}

export default LayoutWrapper
