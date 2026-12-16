import React, { useId } from 'react'
import Svg, { Circle, Mask, Path, SvgProps } from 'react-native-svg'

import useTheme from '@common/hooks/useTheme'

/**
 * A QR code cut out of a filled circle, the QR-based hardware wallets in the style of
 * `TrezorBadgeIcon` and `LedgerBadgeIcon`
 */
const QrBadgeIcon: React.FC<SvgProps> = ({ width = 24, height = 24, color, ...rest }) => {
  const { theme } = useTheme()
  const maskId = useId().replace(/:/g, '')
  const iconColor = color || theme.iconPrimary

  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <Mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
        <Circle cx="12" cy="12" r="10" fill="white" />
        {/* Three finder squares and the dots of the data */}
        <Path
          fill="none"
          stroke="black"
          strokeWidth="1.4"
          strokeLinejoin="round"
          d="M7.5 8.3a.8.8 0 0 1 .8-.8h2a.8.8 0 0 1 .8.8v2a.8.8 0 0 1-.8.8h-2a.8.8 0 0 1-.8-.8ZM12.9 8.3a.8.8 0 0 1 .8-.8h2a.8.8 0 0 1 .8.8v2a.8.8 0 0 1-.8.8h-2a.8.8 0 0 1-.8-.8ZM7.5 13.7a.8.8 0 0 1 .8-.8h2a.8.8 0 0 1 .8.8v2a.8.8 0 0 1-.8.8h-2a.8.8 0 0 1-.8-.8Z"
        />
        <Path
          fill="none"
          stroke="black"
          strokeWidth="1.4"
          strokeLinecap="round"
          d="M13 13h.01M16.4 13h.01M14.7 14.7h.01M13 16.4h.01M16.4 16.4h.01"
        />
      </Mask>
      <Circle cx="12" cy="12" r="10" fill={iconColor} mask={`url(#${maskId})`} />
    </Svg>
  )
}

export default React.memo(QrBadgeIcon)
