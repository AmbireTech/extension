import React, { FC } from 'react'
import { G, Path, Svg, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

// The arrows sit 0.707 from the viewBox edge, so a line over 1.4 clips their round caps

const FlipIcon: FC<Omit<SvgProps, 'strokeWidth'>> = ({ width, height, color, ...rest }) => {
  const { theme } = useTheme()
  return (
    <Svg
      viewBox="-0.54 -0.55 12.51 12.51"
      width={width}
      height={height}
      testID="flip-icon"
      {...rest}
    >
      <G
        strokeLinejoin="round"
        fill="none"
        stroke={color || theme.iconPrimary}
        strokeWidth={getGlyphStrokeWidth(12.51, width)}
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
