import React from 'react'
import Svg, { G, Path, SvgProps } from 'react-native-svg'

import {
  getContainedGlyphTransform,
  getGlyphStrokeWidth,
  KEY_PATH,
  SHIELD_PATH
} from '@common/assets/svg/glyphs'

import useTheme from '@common/hooks/useTheme'

// The shield's outer size, its middle a little below the grid's
const KEY = getContainedGlyphTransform(12, 12.25, 17)

/** `KEY_PATH` inside `SHIELD_PATH` */
const PrivateKeyIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  const iconColor = color || theme.iconPrimary
  const strokeWidth = getGlyphStrokeWidth(24, width)

  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" {...rest} fill="none">
      <Path
        d={SHIELD_PATH}
        stroke={iconColor}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <G transform={KEY.transform}>
        <Path
          d={KEY_PATH}
          stroke={iconColor}
          // The shield's line, on the key's 24 grid
          strokeWidth={strokeWidth / KEY.scale}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </G>
    </Svg>
  )
}

export default React.memo(PrivateKeyIcon)
