import React, { FC } from 'react'
import { Path, Svg, SvgProps } from 'react-native-svg'

import SafeIcon, { SAFE_ICON_INLINE_SCALE } from '@common/assets/svg/SafeIcon'
import useTheme from '@common/hooks/useTheme'

/**
 * The outline icons of the privacy setup rows, drawn with a 1.8 stroke on a 24x24 grid. Each
 * fills the same 18x18 area (3 to 21), so all read the same size and weight
 */
const PATHS = {
  network:
    'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M3 12h18M12 3c2.5 2.5 3.5 6 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-6-3.5-9s1-6.5 3.5-9',
  user: 'M7.5 7.5a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0-9 0M3.5 21c1.6-3.9 4.9-5.5 8.5-5.5s6.9 1.6 8.5 5.5',
  swap: 'M17 3l4 4-4 4M21 7H3M7 21l-4-4 4-4M3 17h18',
  fuel: 'M5 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h14M15 10h1.5a2 2 0 0 1 2 2v4.5a1.25 1.25 0 0 0 2.5 0V8l-3-3M8 8h4',
  chart: 'M3 21h18M7 17v-6M12 17V4M17 17V8',
  coins: 'M9.5 8a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13M8.14 8.14A6.5 6.5 0 1 1 15.86 15.86'
}

/** The outline icons, plus `safe`: the Safe logo in its brand colors, for the rows about Safe accounts */
export type PrivacyItemIconType = keyof typeof PATHS | 'safe'

type Props = SvgProps & {
  type: PrivacyItemIconType
}

const PrivacyItemIcon: FC<Props> = ({ type, width = 20, height = 20, color, ...rest }) => {
  const { theme } = useTheme()

  if (type === 'safe') {
    return (
      <SafeIcon
        width={Number(width) * SAFE_ICON_INLINE_SCALE}
        height={Number(height) * SAFE_ICON_INLINE_SCALE}
      />
    )
  }

  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <Path
        d={PATHS[type]}
        stroke={color || theme.iconPrimary}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export default React.memo(PrivacyItemIcon)
