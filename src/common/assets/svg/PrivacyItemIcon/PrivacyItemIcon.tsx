import React, { FC } from 'react'
import { Path, Svg, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'

import SafeIcon, { SAFE_ICON_INLINE_SCALE } from '@common/assets/svg/SafeIcon'
import useTheme from '@common/hooks/useTheme'

/**
 * The outline icons of the privacy setup rows, drawn with the glyph line on a 24x24 grid. Each
 * fills the same 18x18 area (3 to 21), so all read the same size and weight
 */
const PATHS = {
  network:
    'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M3 12h18M12 3c2.5 2.5 3.5 6 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-6-3.5-9s1-6.5 3.5-9',
  user: 'M7.5 7.5a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0-9 0M3.5 21c1.6-3.9 4.9-5.5 8.5-5.5s6.9 1.6 8.5 5.5',
  users:
    'M5.5 7.5a4 4 0 1 0 8 0a4 4 0 1 0-8 0M3 20.5c1.2-3.4 3.6-5 6.5-5s5.3 1.6 6.5 5M16 3.9a4 4 0 0 1 0 7.2M18.5 15.9c1.2.8 2 2.2 2.5 4.6',
  swap: 'M17 3l4 4-4 4M21 7H3M7 21l-4-4 4-4M3 17h18',
  fuel: 'M5 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h14M15 10h1.5a2 2 0 0 1 2 2v4.5a1.25 1.25 0 0 0 2.5 0V8l-3-3M8 8h4',
  chart: 'M3 21h18M7 17v-6M12 17V4M17 17V8',
  coins: 'M9.5 8a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13M8.14 8.14A6.5 6.5 0 1 1 15.86 15.86',
  search: 'M10.5 3a7.5 7.5 0 1 0 0 15a7.5 7.5 0 1 0 0-15M21 21l-5.2-5.2',
  shield:
    'M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6L12 3ZM8.5 12l2.5 2.5 4.5-4.5',
  lightning: 'M13.5 3 4.5 13.5h7L10.5 21l9-10.5h-7l1-7.5Z',
  mail: 'M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7ZM3.5 6.5 12 13l8.5-6.5',
  trend: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  ledger: 'M3 8V3h6M15 3h6v5M3 16v5h6M21 16v5h-6M10 8v8h5',
  bug: 'M9 6.5a3 3 0 0 1 6 0V7H9v-.5ZM7 10a3 3 0 0 1 3-3h4a3 3 0 0 1 3 3v5a5 5 0 0 1-10 0v-5ZM7 11h10M12 11v9M3 13h4M17 13h4M4 7.5l3 2M20 7.5l-3 2M4 20l3.3-2.5M20 20l-3.3-2.5',
  sparkles:
    'M10 3l1.8 4.7 4.7 1.8-4.7 1.8L10 16l-1.8-4.7L3.5 9.5l4.7-1.8L10 3ZM17.5 14l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1 1-2.5Z',
  withdraw: 'M12 3v12M7 10l5 5 5-5M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4'
}

/** The outline icons, plus `safe`: the Safe logo in its brand colors, for the rows about Safe */
export type PrivacyItemIconType = keyof typeof PATHS | 'safe'

type Props = Omit<SvgProps, 'strokeWidth'> & {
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
        strokeWidth={getGlyphStrokeWidth(24, width)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export default React.memo(PrivacyItemIcon)
