import React, { FC } from 'react'
import { Circle, G, Path, Svg, SvgProps } from 'react-native-svg'

import {
  CHECK_PATH,
  getContainedGlyphTransform,
  getGlyphStrokeWidth,
  GLYPH_STROKE_WIDTH
} from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

const STROKE_WIDTH = getGlyphStrokeWidth(29.06)
/**
 * The check badge in the cut corner of the page. It is filled with the check cut out of it,
 * because a ring at this line width closes up around the check
 */
const BADGE_OUTER_RADIUS = 4.364
const BADGE_CHECK = getContainedGlyphTransform(
  BADGE_OUTER_RADIUS,
  BADGE_OUTER_RADIUS,
  BADGE_OUTER_RADIUS * 2
)

const TosIcon: FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  return (
    <Svg viewBox="-2.16 -2.16 26.88 29.06" width={width} height={height} {...rest}>
      <G
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        stroke={color}
        strokeWidth={STROKE_WIDTH}
      >
        <Path d="M6.545 15.273H12" />
        <Path d="M6.545 10.909h8.727" />
        <Path d="M9.818 2.182h6.545c3.633.2 5.455 1.538 5.455 6.535v8.738" />
        <Path d="M2.182 9.829v7.6c0 4.375 1.091 6.567 6.545 6.567h6.545" />
        <Path d="M21.818 17.455 15.273 24v-3.272q0-3.273 3.273-3.273Z" />
      </G>
      <Circle cx={BADGE_OUTER_RADIUS} cy={BADGE_OUTER_RADIUS} r={BADGE_OUTER_RADIUS} fill={color} />
      <G transform={BADGE_CHECK.transform}>
        <Path
          d={CHECK_PATH}
          fill="none"
          // The rows the icon sits on
          stroke={theme.secondaryBackground}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={GLYPH_STROKE_WIDTH}
        />
      </G>
    </Svg>
  )
}

export default React.memo(TosIcon)
