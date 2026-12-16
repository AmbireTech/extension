import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'

import useTheme from '@common/hooks/useTheme'

const OpenIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 20,
  height = 20,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox="0 0 20 20" {...rest} fill="none">
      <Path
        strokeLinejoin="round"
        stroke={color || theme.iconPrimary}
        strokeLinecap="round"
        strokeWidth={getGlyphStrokeWidth(20, width)}
        d="M11.2 4H16m0 0v4.8M16 4l-6.4 6.4M8.8 4.8H6a2 2 0 0 0-2 2V14a2 2 0 0 0 2 2h7.2a2 2 0 0 0 2-2v-2.8"
      />
    </Svg>
  )
}

export default React.memo(OpenIcon)
