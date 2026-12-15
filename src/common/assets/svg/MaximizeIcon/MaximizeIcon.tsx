import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { GLYPH_STROKE_WIDTH } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

const MaximizeIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()

  return (
    <Svg viewBox="0 0 24 24" width={width} height={height} {...rest} fill="none">
      <Path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M4 14V20H10M20 10V4H14"
        stroke={color || theme.iconPrimary}
        strokeWidth={GLYPH_STROKE_WIDTH}
      />
      <Path
        strokeLinejoin="round"
        d="M4 20L9 15M20 4L15 9"
        stroke={color || theme.iconPrimary}
        strokeWidth={GLYPH_STROKE_WIDTH}
        strokeLinecap="round"
      />
    </Svg>
  )
}

export default React.memo(MaximizeIcon)
