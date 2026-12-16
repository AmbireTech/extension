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
    <Svg width={width} height={height} viewBox="0 0 24 24" {...rest} fill="none">
      <Path
        strokeLinejoin="round"
        stroke={color || theme.iconPrimary}
        strokeLinecap="round"
        strokeWidth={getGlyphStrokeWidth(24, width)}
        d="M14 3.5h6.5V10M20.5 3.5l-9 9M10 4.5H5.5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V14"
      />
    </Svg>
  )
}

export default React.memo(OpenIcon)
