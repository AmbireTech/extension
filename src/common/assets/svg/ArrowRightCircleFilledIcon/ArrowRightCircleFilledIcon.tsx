import React from 'react'
import { ColorValue } from 'react-native'
import Svg, { Circle, G, Path, SvgProps } from 'react-native-svg'

import { ARROW_RIGHT_PATH, getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

const ArrowRightCircleFilledIcon: React.FC<
  Omit<SvgProps, 'strokeWidth'> & {
    containerColor?: ColorValue
  }
> = ({ width = 32, height = 32, color, containerColor, ...props }) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox="0 0 32 32" {...props}>
      <Circle cx="16" cy="16" r="16" fill={containerColor || theme.primaryBackground} />
      {/* The set's arrow as a 20 icon in the middle of the 32 circle, drawn on its 24 grid */}
      <G transform="translate(6 6) scale(0.8333)">
        <Path
          d={ARROW_RIGHT_PATH}
          fill="none"
          stroke={color || theme.iconPrimary}
          strokeLinecap="round"
          strokeLinejoin="round"
          // The arrow is a 20 icon inside the 32 circle, so it takes the line of a 20 icon
          strokeWidth={getGlyphStrokeWidth(24, (Number(width) * 20) / 32)}
        />
      </G>
    </Svg>
  )
}

export default React.memo(ArrowRightCircleFilledIcon)
