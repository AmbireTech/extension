import React from 'react'
import Svg, { Circle, Path, SvgProps } from 'react-native-svg'

import { SAFE_SYMBOL_PATHS } from '@common/assets/svg/glyphs'

/**
 * SafeLogo is a full-bleed disc, while the icons it sits next to inset their artwork in
 * their box (the badge icons draw a r=10 circle in a 24x24 one). Multiply the size shared
 * with those icons by this ratio so the Safe disc reads the same size as theirs.
 */
export const SAFE_ICON_INLINE_SCALE = 20 / 24

/** The Safe brand colors of the icon: its disc and the symbol drawn on it */
export const SAFE_ICON_BACKGROUND_COLOR = '#68FF7A'
export const SAFE_ICON_SYMBOL_COLOR = 'black'

const SafeLogo: React.FC<SvgProps> = ({ width = 57, height = 57, style }) => {
  return (
    <Svg width={width} height={height} viewBox="0 0 100 100" fill="none" style={style}>
      <Circle cx="50" cy="50" r="50" fill={SAFE_ICON_BACKGROUND_COLOR} />
      {SAFE_SYMBOL_PATHS.map((path) => (
        <Path key={path} d={path} fill={SAFE_ICON_SYMBOL_COLOR} />
      ))}
    </Svg>
  )
}

export default React.memo(SafeLogo)
