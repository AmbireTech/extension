import React from 'react'
import Svg, { Circle, Path, SvgProps } from 'react-native-svg'

import { SAFE_SYMBOL_PATHS } from '@common/assets/svg/glyphs'

/** Safe's brand green, the same in light and dark themes */
export const SAFE_BRAND_GREEN = '#30FD7E'

/**
 * The Safe artwork is drawn edge to edge in a 100x100 box, while the other badge icons
 * inset a r=10 circle in a 24x24 one. Padding the viewBox to 120 shrinks the disc to the
 * same 20/24 of the icon box, so Safe no longer reads as bigger next to Ledger or Trezor.
 */
const PADDED_VIEW_BOX = '-10 -10 120 120'

interface SafeBadgeIconProps extends SvgProps {
  symbolColor?: string
}

const SafeBadgeIcon: React.FC<SafeBadgeIconProps> = ({
  width = 24,
  height = 24,
  color,
  symbolColor,
  ...rest
}) => {
  const circleColor = color || SAFE_BRAND_GREEN
  const markColor = symbolColor || '#000000'

  return (
    <Svg width={width} height={height} viewBox={PADDED_VIEW_BOX} fill="none" {...rest}>
      <Circle cx="50" cy="50" r="50" fill={circleColor} />
      {SAFE_SYMBOL_PATHS.map((path) => (
        <Path key={path} d={path} fill={markColor} />
      ))}
    </Svg>
  )
}

export default React.memo(SafeBadgeIcon)
