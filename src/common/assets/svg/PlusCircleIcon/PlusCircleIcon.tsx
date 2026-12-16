import React from 'react'
import Svg, { G, Path, SvgProps } from 'react-native-svg'

import {
  CIRCLE_PATH,
  getContainedGlyphTransform,
  getGlyphStrokeWidth,
  GLYPH_STROKE_WIDTH,
  PLUS_PATH
} from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

// The circle's outer size: its 18 diameter plus the line
const PLUS = getContainedGlyphTransform(12, 12, 18 + GLYPH_STROKE_WIDTH)

/** A plus in a circle outline */
const PlusCircleIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  const iconColor = color || theme.iconPrimary
  const strokeWidth = getGlyphStrokeWidth(24, width)

  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" {...rest} fill="none">
      <Path d={CIRCLE_PATH} stroke={iconColor} strokeWidth={strokeWidth} />
      <G transform={PLUS.transform}>
        <Path
          d={PLUS_PATH}
          stroke={iconColor}
          strokeLinecap="round"
          // The circle's line, on the plus's 24 grid
          strokeWidth={strokeWidth / PLUS.scale}
        />
      </G>
    </Svg>
  )
}

export default React.memo(PlusCircleIcon)
