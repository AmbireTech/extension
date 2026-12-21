import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'

import useTheme from '@common/hooks/useTheme'

/**
 * A window open on a monitor. The window sits inside the screen instead of overlapping
 * the monitor's edge, so it needs no fill and works on any background.
 */
const PendingActionWindowIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 36,
  height = 36,
  color,
  ...rest
}) => {
  const { theme } = useTheme()

  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <Path
        stroke={color || theme.iconPrimary}
        strokeWidth={getGlyphStrokeWidth(24, width)}
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M5 3.25h14a3 3 0 0 1 3 3v7.5a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3v-7.5a3 3 0 0 1 3-3ZM12 16.75v4M8 20.75h8M9 6.75h6a2 2 0 0 1 2 2v2.5a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-2.5a2 2 0 0 1 2-2Z"
      />
    </Svg>
  )
}

export default React.memo(PendingActionWindowIcon)
