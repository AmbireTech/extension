import React, { FC, memo } from 'react'
import Svg, { Circle, Path, SvgProps } from 'react-native-svg'

import { GLYPH_STROKE_WIDTH } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

const AvatarIcon: FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()

  return (
    <Svg width={width} height={height} fill="none" viewBox="0 0 24 24" {...rest}>
      <Circle
        strokeLinejoin="round"
        cx="12"
        cy="10"
        r="3"
        stroke={color || theme.iconPrimary}
        strokeLinecap="round"
        strokeWidth={GLYPH_STROKE_WIDTH}
      />
      <Circle
        strokeLinecap="round"
        strokeLinejoin="round"
        cx="12"
        cy="12"
        r="9"
        stroke={color || theme.iconPrimary}
        strokeWidth={GLYPH_STROKE_WIDTH}
      />
      <Path
        strokeLinejoin="round"
        stroke={color || theme.iconPrimary}
        strokeLinecap="round"
        strokeWidth={GLYPH_STROKE_WIDTH}
        d="M18 18.706c-.354-1.063-1.134-2.003-2.219-2.673C14.697 15.363 13.367 15 12 15s-2.697.363-3.781 1.033c-1.085.67-1.865 1.61-2.219 2.673"
      />
    </Svg>
  )
}

export default memo(AvatarIcon)
