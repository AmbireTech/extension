import React from 'react'
import Svg, { Circle, Path, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'

import useTheme from '@common/hooks/useTheme'

const TrezorLockIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <Circle
        cx="12"
        cy="12"
        r="9"
        stroke={color || theme.iconPrimary}
        strokeWidth={getGlyphStrokeWidth(24, width)}
      />
      <Path
        stroke={color || theme.iconPrimary}
        strokeWidth={getGlyphStrokeWidth(24, width)}
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M15.5 10.5v5L12 17.25 8.5 15.5v-5h7ZM14.25 10.5V9a2.25 2.25 0 0 0-4.5 0v1.5"
      />
    </Svg>
  )
}

export default React.memo(TrezorLockIcon)
