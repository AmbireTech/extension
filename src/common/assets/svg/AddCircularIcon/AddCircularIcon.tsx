import React from 'react'
import Svg, { Circle, G, Path, SvgProps } from 'react-native-svg'

import { GLYPH_STROKE_WIDTH } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

const AddCircularIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" {...rest} fill="none">
      <Circle
        strokeLinecap="round"
        strokeLinejoin="round"
        cx="12"
        cy="12"
        r="8.25"
        stroke={color || theme.iconPrimary}
        strokeWidth={GLYPH_STROKE_WIDTH}
      />
      <Path
        strokeLinejoin="round"
        stroke={color || theme.iconPrimary}
        strokeLinecap="round"
        strokeWidth={GLYPH_STROKE_WIDTH}
        d="M12 8v8M16 12H8"
      />
    </Svg>
  )
}

export default React.memo(AddCircularIcon)
