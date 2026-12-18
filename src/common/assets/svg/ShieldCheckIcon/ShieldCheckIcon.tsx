import React, { FC, memo } from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { SHIELD_PATH, getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

const ShieldCheckIcon: FC<Omit<SvgProps, 'strokeWidth'>> = ({ width, height, color }) => {
  const { theme } = useTheme()
  const iconColor = color || theme.iconPrimary
  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none">
      <Path
        d={`${SHIELD_PATH}M8.5 12l2.5 2.5 4.5-4.5`}
        stroke={iconColor}
        strokeWidth={getGlyphStrokeWidth(24, width)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export default memo(ShieldCheckIcon)
