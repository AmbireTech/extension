import React, { FC } from 'react'
import { G, Path, Svg, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

// Drawn edge to edge, so its line is set as for the 13 box it would fill with the usual margins.
// The arrows sit 0.707 from the viewBox edge, so the line has to stay under 1.4 or their round caps are clipped
const STROKE_WIDTH = getGlyphStrokeWidth(13)

const FlipIcon: FC<Omit<SvgProps, 'strokeWidth'>> = ({ width, height, color, ...rest }) => {
  const { theme } = useTheme()
  return (
    <Svg viewBox="0 0 11.419 11.414" width={width} height={height} testID="flip-icon" {...rest}>
      <G
        strokeLinejoin="round"
        fill="none"
        stroke={color || theme.iconPrimary}
        strokeWidth={STROKE_WIDTH}
        strokeLinecap="round"
      >
        <G>
          <Path d="m.707 8.217 2.49 2.49 2.49-2.49" />
          <Path d="M3.197 4.441v6.266" />
        </G>
        <G>
          <Path d="M10.712 3.197 8.222.707l-2.489 2.49" />
          <Path d="M8.222 6.973V.707" />
        </G>
      </G>
    </Svg>
  )
}

export default React.memo(FlipIcon)
