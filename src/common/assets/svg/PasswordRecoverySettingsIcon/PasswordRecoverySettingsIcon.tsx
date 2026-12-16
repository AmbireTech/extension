import React from 'react'
import Svg, { Circle, G, Path, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

const PasswordRecoverySettingsIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  const iconColor = color || theme.iconPrimary
  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" {...rest} fill="none">
      <G
        stroke={iconColor}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={getGlyphStrokeWidth(24, width)}
      >
        <Path d="M8.363 16.849H4.727v3.636" />
        <Path d="M20.28 14.218a8.573 8.573 0 0 1-14.941 3.176M15.637 7.151h3.636V3.515" />
        <Path d="M3.72 9.782a8.571 8.571 0 0 1 14.941-3.176" />
        <Path d="M17 14.375H7" />
      </G>
      {/* The masked password is drawn as dots: its asterisks clog at this line width */}
      <Circle cx="7.94" cy="10.94" r="1.1" fill={iconColor} />
      <Circle cx="12" cy="10.94" r="1.1" fill={iconColor} />
      <Circle cx="16.06" cy="10.94" r="1.1" fill={iconColor} />
    </Svg>
  )
}

export default React.memo(PasswordRecoverySettingsIcon)
