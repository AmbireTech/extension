import React, { useId } from 'react'
import Svg, { Circle, G, Mask, Path, SvgProps } from 'react-native-svg'

import { AMBIRE_FLAME_MIDDLE_PATH, AMBIRE_FLAME_SIDES_PATH } from '@common/assets/svg/glyphs'

import useTheme from '@common/hooks/useTheme'

/**
 * The Ambire flame cut out of a filled circle, the Ambire Ice hardware wallet in the style of
 * `TrezorBadgeIcon` and `LedgerBadgeIcon`
 */
const AmbireIceBadgeIcon: React.FC<SvgProps> = ({ width = 24, height = 24, color, ...rest }) => {
  const { theme } = useTheme()
  const maskId = useId().replace(/:/g, '')
  const iconColor = color || theme.iconPrimary

  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <Mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
        <Circle cx="12" cy="12" r="10" fill="white" />
        {/* The flame of `AmbireLogoMono` */}
        <G transform="translate(4.128 4.784) scale(0.656)">
          <Path fill="black" d={AMBIRE_FLAME_SIDES_PATH} />
          <Path
            fill="black"
            stroke="black"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth=".5"
            d={AMBIRE_FLAME_MIDDLE_PATH}
          />
        </G>
      </Mask>
      <Circle cx="12" cy="12" r="10" fill={iconColor} mask={`url(#${maskId})`} />
    </Svg>
  )
}

export default React.memo(AmbireIceBadgeIcon)
