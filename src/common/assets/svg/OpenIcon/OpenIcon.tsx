import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { ARROW_UP_RIGHT_PATH, getGlyphStrokeWidth } from '@common/assets/svg/glyphs'

import useTheme from '@common/hooks/useTheme'

const OpenIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 20,
  height = 20,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  const iconColor = color || theme.iconPrimary
  const strokeWidth = getGlyphStrokeWidth(24, width)

  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" {...rest} fill="none">
      <Path
        strokeLinejoin="round"
        stroke={iconColor}
        strokeLinecap="round"
        strokeWidth={strokeWidth}
        d="M10 4.5H5.5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V14"
      />
      {/* The box's open corner */}
      <Path
        strokeLinejoin="round"
        stroke={iconColor}
        strokeLinecap="round"
        strokeWidth={strokeWidth}
        d={ARROW_UP_RIGHT_PATH}
        transform="translate(4 -4)"
      />
    </Svg>
  )
}

export default React.memo(OpenIcon)
