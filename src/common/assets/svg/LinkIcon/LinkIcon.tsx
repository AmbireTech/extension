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
    <Svg width={width} height={height} viewBox="0 0 20 20" fill="none" {...rest}>
      <Path
        stroke={strokeColor}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={getGlyphStrokeWidth(20, width)}
        d="m11.667 8.333-3.333 3.334"
      />
      <Path
        strokeLinejoin="round"
        stroke={strokeColor}
        strokeLinecap="round"
        strokeWidth={getGlyphStrokeWidth(20, width)}
        d="M13.333 10.833 15 9.167A2.946 2.946 0 0 0 10.833 5L9.166 6.667m-2.5 2.5L5 10.833A2.946 2.946 0 0 0 9.167 15l1.666-1.667"
      />
    </Svg>
  )
}

export default React.memo(LinkIcon)
