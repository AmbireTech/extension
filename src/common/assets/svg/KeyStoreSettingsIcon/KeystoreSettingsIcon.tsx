import React from 'react'
import Svg, { Circle, Path, Rect, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

const KeyStoreSettingsIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox="-1.75 -1.75 27.5 27.5" {...rest} fill="none">
      <Rect
        strokeLinecap="round"
        strokeLinejoin="round"
        width="14"
        height="22"
        x="5"
        y="1"
        stroke={color || theme.iconPrimary}
        strokeWidth={getGlyphStrokeWidth(27.5)}
        rx="2"
      />
      <Path
        strokeWidth={getGlyphStrokeWidth(27.5)}
        strokeLinejoin="round"
        stroke={color || theme.iconPrimary}
        strokeLinecap="round"
        d="M17 14.375H7"
      />
      {/* The masked password is drawn as dots: its asterisks clog at this line width */}
      <Circle cx="7.94" cy="10.94" r="1.1" fill={color || theme.iconPrimary} />
      <Circle cx="12" cy="10.94" r="1.1" fill={color || theme.iconPrimary} />
      <Circle cx="16.06" cy="10.94" r="1.1" fill={color || theme.iconPrimary} />
      <Path
        strokeWidth={getGlyphStrokeWidth(27.5)}
        strokeLinejoin="round"
        stroke={color || theme.iconPrimary}
        strokeLinecap="round"
        d="M9.5 3.5h5"
      />
      <Circle
        strokeWidth={getGlyphStrokeWidth(27.5)}
        strokeLinecap="round"
        strokeLinejoin="round"
        cx="12"
        cy="20"
        r=".5"
        fill={color || theme.iconPrimary}
        stroke={color || theme.iconPrimary}
      />
    </Svg>
  )
}

export default React.memo(KeyStoreSettingsIcon)
