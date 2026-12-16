import React from 'react'
import Svg, { Circle, G, Path, SvgProps } from 'react-native-svg'

import {
  CHECK_PATH,
  getContainedGlyphTransform,
  getGlyphStrokeWidth
} from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

const STROKE_WIDTH = getGlyphStrokeWidth(20)
const CIRCLE_RADIUS = 7.5
const CHECK = getContainedGlyphTransform(10, 10, CIRCLE_RADIUS * 2 + STROKE_WIDTH)

const CheckIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 20,
  height = 20,
  color,
  ...props
}) => {
  const { theme } = useTheme()

  return (
    <Svg width={width} height={height} viewBox="0 0 20 20" {...props} fill="none">
      <Circle
        cx="10"
        cy="10"
        r={CIRCLE_RADIUS}
        stroke={color || theme.successDecorative}
        strokeWidth={STROKE_WIDTH}
      />
      <G transform={CHECK.transform}>
        <Path
          d={CHECK_PATH}
          stroke={color || theme.successDecorative}
          strokeLinecap="round"
          strokeLinejoin="round"
          // The circle's line, on the check's 24 grid
          strokeWidth={STROKE_WIDTH / CHECK.scale}
        />
      </G>
    </Svg>
  )
}

export default React.memo(CheckIcon)
