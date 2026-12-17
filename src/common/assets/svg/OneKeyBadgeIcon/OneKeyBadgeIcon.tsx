import React, { useId } from 'react'
import Svg, { Circle, G, Mask, Path, SvgProps } from 'react-native-svg'

import useTheme from '@common/hooks/useTheme'

/** The OneKey mark cut out of a filled circle, like `TrezorBadgeIcon` and `LedgerBadgeIcon` */
const OneKeyBadgeIcon: React.FC<SvgProps> = ({ width = 24, height = 24, color, ...rest }) => {
  const { theme } = useTheme()
  const maskId = useId().replace(/:/g, '')
  const iconColor = color || theme.iconPrimary

  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <Mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
        <Circle cx="12" cy="12" r="10" fill="white" />
        {/* The mark of `OneKeyLogo`, drawn on its 144 grid */}
        <G transform="translate(1.754 1.754) scale(0.1423)">
          <Path
            fill="black"
            fillRule="evenodd"
            d="M58.4753 30.5305H78.5053V63.5381H66.0865V41.1562H54.9613L58.4753 30.5305ZM72.0004 113.469C84.6164 113.469 94.8437 103.242 94.8437 90.6261C94.8437 78.0101 84.6164 67.7828 72.0004 67.7828C59.3844 67.7828 49.1571 78.0101 49.1571 90.6261C49.1571 103.242 59.3844 113.469 72.0004 113.469ZM72.0004 103.099C78.8889 103.099 84.4731 97.5145 84.4731 90.626C84.4731 83.7375 78.8889 78.1533 72.0004 78.1533C65.1119 78.1533 59.5276 83.7375 59.5276 90.626C59.5276 97.5145 65.1119 103.099 72.0004 103.099Z"
          />
        </G>
      </Mask>
      <Circle cx="12" cy="12" r="10" fill={iconColor} mask={`url(#${maskId})`} />
    </Svg>
  )
}

export default React.memo(OneKeyBadgeIcon)
