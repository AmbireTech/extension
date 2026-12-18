import React, { FC, memo } from 'react'
import { Path, Svg, SvgProps } from 'react-native-svg'

import { GLYPH_STROKE_WIDTH, SHIELD_PATH } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

/**
 * The filled shield with a check. The view box is the 24 grid cropped to the shield and its
 * line, so it fills the narrow boxes it is given; the shield is filled and outlined in one
 * colour, so it is as big as the outline shields
 */
const ShieldCheckFilledIcon: FC<Omit<SvgProps, 'strokeWidth'>> = ({ width, height, color }) => {
  const { theme } = useTheme()
  const iconColor = color || theme.successDecorative
  return (
    <Svg viewBox="3.5 2.25 17 19.75" width={width} height={height}>
      <Path
        d={SHIELD_PATH}
        fill={iconColor}
        stroke={iconColor}
        strokeWidth={GLYPH_STROKE_WIDTH}
        strokeLinejoin="round"
      />
      <Path
        d="M8.5 12l2.5 2.5 4.5-4.5"
        fill="none"
        stroke={theme.primaryBackground}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={GLYPH_STROKE_WIDTH}
      />
    </Svg>
  )
}

export default memo(ShieldCheckFilledIcon)
