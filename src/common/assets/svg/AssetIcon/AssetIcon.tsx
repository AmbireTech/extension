import React, { FC } from 'react'
import { G, Path, Svg, SvgProps } from 'react-native-svg'

import {
  CIRCLE_PATH,
  DOLLAR_PATH,
  getContainedGlyphTransform,
  getGlyphStrokeWidth,
  GLYPH_STROKE_WIDTH
} from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

// The circle's outer size: its 18 diameter plus the line
const DOLLAR = getContainedGlyphTransform(12, 12, 18 + GLYPH_STROKE_WIDTH)

const AssetIcon: FC<Omit<SvgProps, 'strokeWidth'>> = ({ width, height, color, ...rest }) => {
  const { theme } = useTheme()
  const iconColor = color || theme.iconPrimary
  const strokeWidth = getGlyphStrokeWidth(24, width)

  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" {...rest} fill="none">
      <Path
        strokeLinecap="round"
        strokeLinejoin="round"
        stroke={iconColor}
        strokeWidth={strokeWidth}
        d={CIRCLE_PATH}
      />
      <G transform={DOLLAR.transform}>
        <Path
          stroke={iconColor}
          strokeLinecap="round"
          strokeLinejoin="round"
          // The circle's line, on the dollar's 24 grid
          strokeWidth={strokeWidth / DOLLAR.scale}
          d={DOLLAR_PATH}
        />
      </G>
    </Svg>
  )
}

export default React.memo(AssetIcon)
