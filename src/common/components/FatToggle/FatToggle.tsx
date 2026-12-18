import React from 'react'
import { ViewStyle } from 'react-native'

import Toggle, { ToggleProps } from '@common/components/Toggle/Toggle'
import { isWeb } from '@common/config/env'
import { getPillRadius } from '@common/styles/utils/common'

const FatToggle: React.FC<
  ToggleProps & {
    width?: number
    height?: number
  }
> = ({ width = 52, height = 28, ...props }) => {
  return (
    <Toggle
      {...props}
      trackStyle={{
        width: width,
        height: height,
        borderRadius: getPillRadius(height),
        ...(props.trackStyle as ViewStyle) // TODO: Figure out the mismatch between types
      }}
      toggleStyle={{
        top: isWeb ? 2 : -2,
        width: height - 4,
        height: height - 4,
        transform: isWeb
          ? ((props.isOn ? `translateX(${width - height + 2}px)` : 'translateX(2px)') as any)
          : [{ translateX: props.isOn ? width - height - 2 : -2 }],
        ...(props.toggleStyle as ViewStyle)
      }}
    />
  )
}

export default React.memo(FatToggle)
