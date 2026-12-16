import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'

import useTheme from '@common/hooks/useTheme'

const SwapAndBridgeIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()

  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <Path
        d="M3.5 11.5v-1A3.5 3.5 0 0 1 7 7h13.5M17 3.5 20.5 7 17 10.5M20.5 12.5v1a3.5 3.5 0 0 1-3.5 3.5H3.5M7 13.5 3.5 17 7 20.5"
        stroke={color || theme.iconPrimary}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={getGlyphStrokeWidth(24, width)}
      />
    </Svg>
  )
}

export default React.memo(SwapAndBridgeIcon)
