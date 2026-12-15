import React from 'react'
import Svg, { Circle, Path } from 'react-native-svg'

import { GLYPH_STROKE_WIDTH } from '@common/assets/svg/glyphs'

import useTheme from '@common/hooks/useTheme'
import { LegendsSvgProps } from '@legends/types/svg'

const SearchIcon: React.FC<Omit<LegendsSvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <Circle
        strokeLinecap="round"
        strokeLinejoin="round"
        cx="11"
        cy="11"
        r="7"
        stroke={color || theme.iconPrimary}
        strokeWidth={GLYPH_STROKE_WIDTH}
      />
      <Path
        strokeLinejoin="round"
        stroke={color || theme.iconPrimary}
        strokeLinecap="round"
        strokeWidth={GLYPH_STROKE_WIDTH}
        d="M11 8a3 3 0 0 0-3 3M20 20l-4-4"
      />
    </Svg>
  )
}

export default React.memo(SearchIcon)
