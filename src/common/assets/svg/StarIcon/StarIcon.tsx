import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth, STAR_PATH } from '@common/assets/svg/glyphs'

import useTheme from '@common/hooks/useTheme'

const StarIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()

  return (
    <Svg width={width} height={height} viewBox="0 0 20 20" {...rest} fill="none">
      <Path
        strokeLinecap="round"
        strokeLinejoin="round"
        stroke={color || theme.iconPrimary}
        strokeWidth={getGlyphStrokeWidth(20, width)}
        d={STAR_PATH}
      />
    </Svg>
  )
}

export default React.memo(StarIcon)
