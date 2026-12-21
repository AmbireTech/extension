import React from 'react'
import Svg, { Path, Rect, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

/**
 * A QR code: three corner squares with a tiny dot in each, and five dots, kept light so it weighs
 * the same as the line icons next to it
 */
const QR_CODE_PATH =
  'M5.5 4h3a1.5 1.5 0 0 1 1.5 1.5v3a1.5 1.5 0 0 1-1.5 1.5h-3a1.5 1.5 0 0 1-1.5-1.5v-3a1.5 1.5 0 0 1 1.5-1.5ZM15.5 4h3a1.5 1.5 0 0 1 1.5 1.5v3a1.5 1.5 0 0 1-1.5 1.5h-3a1.5 1.5 0 0 1-1.5-1.5v-3a1.5 1.5 0 0 1 1.5-1.5ZM5.5 14h3a1.5 1.5 0 0 1 1.5 1.5v3a1.5 1.5 0 0 1-1.5 1.5h-3a1.5 1.5 0 0 1-1.5-1.5v-3a1.5 1.5 0 0 1 1.5-1.5ZM14.5 14.5h.01M19.5 14.5h.01M17 17h.01M14.5 19.5h.01M19.5 19.5h.01'

const ReceiveIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  const iconColor = color || theme.iconPrimary
  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <Path
        d={QR_CODE_PATH}
        stroke={iconColor}
        strokeWidth={getGlyphStrokeWidth(24, width)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* The tiny dot in the middle of each corner square */}
      <Rect x="6.25" y="6.25" width="1.5" height="1.5" rx="0.3" fill={iconColor} />
      <Rect x="16.25" y="6.25" width="1.5" height="1.5" rx="0.3" fill={iconColor} />
      <Rect x="6.25" y="16.25" width="1.5" height="1.5" rx="0.3" fill={iconColor} />
    </Svg>
  )
}

export default React.memo(ReceiveIcon)
