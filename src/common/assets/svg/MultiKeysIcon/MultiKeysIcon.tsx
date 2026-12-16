import React, { FC } from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

/** Two keys side by side, each a ring with two teeth */
const MultiKeysIcon: FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <Path
        d="M4 6a3 3 0 1 0 6 0a3 3 0 1 0-6 0M7 9v12M7 15.5h2.5M7 18.5h2.5M14 6a3 3 0 1 0 6 0a3 3 0 1 0-6 0M17 9v12M17 15.5h2.5M17 18.5h2.5"
        stroke={color || theme.iconPrimary}
        strokeWidth={getGlyphStrokeWidth(24, width)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export default React.memo(MultiKeysIcon)
