import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

const DiagonalRightArrowIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()

  return (
    <Svg width={width} height={height} {...rest} fill="none" viewBox="3.1 3.1 13.79 13.79">
      <Path
        strokeLinejoin="round"
        stroke={color || theme.iconPrimary}
        strokeLinecap="round"
        strokeWidth={getGlyphStrokeWidth(13.79, width)}
        d="M14 6v8m0 0H6m8 0L7.333 7.333"
      />
    </Svg>
  )
}

export default React.memo(DiagonalRightArrowIcon)
