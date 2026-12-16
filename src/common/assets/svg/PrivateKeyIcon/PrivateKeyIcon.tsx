import React from 'react'
import Svg, { Circle, ClipPath, Defs, G, Path, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth, SHIELD_PATH } from '@common/assets/svg/glyphs'

import useTheme from '@common/hooks/useTheme'

const PrivateKeyIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()

  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" {...rest} fill="none">
      <G
        strokeLinecap="round"
        strokeLinejoin="round"
        stroke={color || theme.iconPrimary}
        strokeWidth={getGlyphStrokeWidth(24, width)}
        clipPath="url(#private-key-icon)"
      >
        <Path d={SHIELD_PATH} />
        <Circle cx="10.256" cy="13.513" r="2.256" />
        <Path d="m11.949 11.82 1.974-1.974M14.77 9l-.846.846m0 0 1.41 1.41" />
      </G>
      <Defs>
        <ClipPath id="private-key-icon">
          <Path fill="#fff" d="M0 0h24v24H0z" />
        </ClipPath>
      </Defs>
    </Svg>
  )
}

export default React.memo(PrivateKeyIcon)
