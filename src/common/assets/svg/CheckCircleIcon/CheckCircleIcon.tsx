import React from 'react'
import Svg, { Circle, G, Path, SvgProps } from 'react-native-svg'

import {
  CHECK_PATH,
  getContainedGlyphTransform,
  getGlyphStrokeWidth,
  GLYPH_STROKE_WIDTH
} from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

const CIRCLE_RADIUS = 9
const CHECK = getContainedGlyphTransform(12, 12, CIRCLE_RADIUS * 2 + GLYPH_STROKE_WIDTH)

/** A check in a circle outline */
const CheckCircleIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...props
}) => {
  const { theme } = useTheme()
  const strokeWidth = getGlyphStrokeWidth(24, width)

  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" {...props} fill="none">
      <Circle
        cx="12"
        cy="12"
        r={CIRCLE_RADIUS}
        stroke={color || theme.successDecorative}
        strokeWidth={strokeWidth}
      />
      <G transform={CHECK.transform}>
        <Path
          d={CHECK_PATH}
          stroke={color || theme.successDecorative}
          strokeLinecap="round"
          strokeLinejoin="round"
          // The circle's line, on the check's 24 grid
          strokeWidth={strokeWidth / CHECK.scale}
        />
      </G>
    </Svg>
  )
}

export default React.memo(CheckCircleIcon)
