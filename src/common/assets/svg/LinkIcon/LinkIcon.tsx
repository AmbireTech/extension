import React from 'react'
import Svg, { G, Path, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

const LinkIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 20,
  height = 20,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  const strokeColor = color || theme.iconPrimary

  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <Path
        stroke={strokeColor}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={getGlyphStrokeWidth(24, width)}
        d="m14.35 9.53-4.82 4.82"
      />
      <Path
        strokeLinejoin="round"
        stroke={strokeColor}
        strokeLinecap="round"
        strokeWidth={getGlyphStrokeWidth(24, width)}
        d="m16.76 13.15 2.41-2.42a4.26 4.26 0 0 0-6.02-6.03l-2.42 2.42m-3.61 3.61L4.7 13.15a4.26 4.26 0 0 0 6.03 6.03l2.42-2.42"
      />
    </Svg>
  )
}

export default React.memo(LinkIcon)
