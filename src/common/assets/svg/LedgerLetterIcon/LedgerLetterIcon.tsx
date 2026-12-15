import React from 'react'
import Svg, { Circle, Path, SvgProps } from 'react-native-svg'

import { GLYPH_STROKE_WIDTH } from '@common/assets/svg/glyphs'

import useTheme from '@common/hooks/useTheme'

const LedgerLetterIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()

  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <Circle
        cx="12"
        cy="12"
        r="9"
        stroke={color || theme.iconPrimary}
        strokeWidth={GLYPH_STROKE_WIDTH}
      />
      <Path
        stroke={color || theme.iconPrimary}
        strokeWidth={GLYPH_STROKE_WIDTH}
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M10 8H8v2M14 8h2v2M10 16H8v-2M14 16h2v-2M11 11v2.5h2"
      />
    </Svg>
  )
}

export default React.memo(LedgerLetterIcon)
