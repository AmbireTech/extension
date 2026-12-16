import React from 'react'
import Svg, { G, Path, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'

import useTheme from '@common/hooks/useTheme'

const PinIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 22,
  height = 22,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox="-1.43 -1.43 26.87 26.87" {...rest}>
      <G fill="none">
        <Path d="M0 0h24v24H0z" />
        <G
          stroke={color || theme.iconPrimary}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={getGlyphStrokeWidth(26.87, width)}
        >
          <Path d="M5.072 15.751a7.025 7.025 0 0 1 3.93-5.324V4.356a5.508 5.508 0 0 1-2.293-3.1h10.584a5.485 5.485 0 0 1-2.287 3.1v6.073a7.017 7.017 0 0 1 3.926 5.323Z" />
          <Path d="M12.002 15.749v7" />
        </G>
      </G>
    </Svg>
  )
}

export default React.memo(PinIcon)
