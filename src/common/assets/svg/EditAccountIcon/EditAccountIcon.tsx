import React from 'react'
import Svg, { Circle, Path, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

const EditAccountIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 72,
  height = 72,
  color
}) => {
  const { theme } = useTheme()
  const strokeColor = color || theme.tertiaryText

  return (
    <Svg width={width} height={height} viewBox="0 0 72 72" fill="none">
      <Circle cx="36" cy="36" r="36" fill={theme.secondaryBackground} />
      <Circle
        strokeLinejoin="round"
        cx="36"
        cy="30.6665"
        r="8"
        stroke={strokeColor}
        strokeWidth={getGlyphStrokeWidth(72)}
        strokeLinecap="round"
      />
      <Circle
        strokeLinecap="round"
        strokeLinejoin="round"
        cx="36"
        cy="36"
        r="24"
        stroke={strokeColor}
        strokeWidth={getGlyphStrokeWidth(72)}
      />
      <Path
        strokeLinejoin="round"
        d="M52 53.8824C51.0562 51.0473 48.9767 48.5421 46.0838 46.7553C43.1909 44.9685 39.6464 44 36 44C32.3536 44 28.8091 44.9685 25.9162 46.7553C23.0233 48.5421 20.9438 51.0473 20 53.8824"
        stroke={strokeColor}
        strokeWidth={getGlyphStrokeWidth(72)}
        strokeLinecap="round"
      />
    </Svg>
  )
}

export default React.memo(EditAccountIcon)
