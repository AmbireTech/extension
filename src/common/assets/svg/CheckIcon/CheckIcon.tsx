import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

const CheckIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 20,
  height = 20,
  color,
  ...props
}) => {
  const { theme } = useTheme()

  return (
    <Svg width={width} height={height} viewBox="0 0 20 20" {...props} fill="none">
      <Path
        stroke={color || theme.successDecorative}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={getGlyphStrokeWidth(20)}
        d="M10 17.5A7.5 7.5 0 1 0 2.5 10a7.522 7.522 0 0 0 7.5 7.5Z"
      />
      <Path
        stroke={color || theme.successDecorative}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={getGlyphStrokeWidth(20)}
        d="m6.458 10 2.359 2.358 4.725-4.716"
      />
    </Svg>
  )
}

export default React.memo(CheckIcon)
