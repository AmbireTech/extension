import React from 'react'
import Svg, { Path, Rect, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

/** A wallet: a card with a band across its top and a short slot */
const WalletIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  const iconColor = color || theme.iconPrimary
  const strokeWidth = getGlyphStrokeWidth(24, width)

  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <Rect
        x="3"
        y="5"
        width="18"
        height="15"
        rx="2"
        stroke={iconColor}
        strokeWidth={strokeWidth}
      />
      <Path
        d="M3 9h18M16 14h2"
        stroke={iconColor}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={strokeWidth}
      />
    </Svg>
  )
}

export default React.memo(WalletIcon)
