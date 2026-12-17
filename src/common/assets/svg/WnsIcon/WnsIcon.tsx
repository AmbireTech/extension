import React, { FC } from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import useTheme from '@common/hooks/useTheme'

const WnsIcon: FC<
  SvgProps & {
    isActive?: boolean
  }
> = ({ width = 24, height = 24, color, isActive, ...rest }) => {
  const { theme } = useTheme()

  return (
    <Svg width={width} height={height} fill="none" {...rest} viewBox="0 0 16 16">
      <Path
        opacity={isActive ? '1' : '0.5'}
        fill={color || theme.iconPrimary}
        d="M3 3V13H4.875L8 8L11.125 13H13V3H11.125V9.875L8 4.875L4.875 9.875V3Z"
      />
    </Svg>
  )
}

export default React.memo(WnsIcon)
