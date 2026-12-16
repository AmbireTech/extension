import React, { FC } from 'react'
import { Circle, G, Path, Svg, SvgProps } from 'react-native-svg'

import {
  CHECK_PATH,
  getContainedGlyphTransform,
  getGlyphStrokeWidth,
  GLYPH_STROKE_WIDTH
} from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

const CIRCLE_RADIUS = 9
const CHECK = getContainedGlyphTransform(12, 12, CIRCLE_RADIUS * 2 + GLYPH_STROKE_WIDTH)

const SuccessIcon: FC<Omit<SvgProps, 'strokeWidth'> & { withCirc?: boolean }> = ({
  width = 24,
  height = 24,
  color,
  withCirc = true
}) => {
  const { theme } = useTheme()
  const strokeWidth = getGlyphStrokeWidth(24, width)
  return (
    <Svg width={width} height={height} viewBox="0 0 24 24">
      {withCirc ? (
        <G
          fill="none"
          stroke={color || theme.iconPrimary}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={strokeWidth}
        >
          <Circle cx="12" cy="12" r={CIRCLE_RADIUS} />
          {/* The circle's line, on the check's 24 grid */}
          <G transform={CHECK.transform} strokeWidth={strokeWidth / CHECK.scale}>
            <Path d={CHECK_PATH} />
          </G>
        </G>
      ) : (
        <G
          fill="none"
          stroke={color || theme.iconPrimary}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={strokeWidth}
        >
          <Path d={CHECK_PATH} />
        </G>
      )}
    </Svg>
  )
}

export default React.memo(SuccessIcon)
