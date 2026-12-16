import React, { FC } from 'react'
import { Path, Svg, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

/** Two keys side by side, with a gap between them so they stay apart at small sizes */
const MultiKeysIcon: FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()

  return (
    <Svg viewBox="0 0 24 24" width={width} height={height} fill="none" {...rest}>
      <Path
        stroke={color || theme.iconPrimary}
        strokeWidth={getGlyphStrokeWidth(24, width)}
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M7.5 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM7.5 10v11M7.5 15.5H10M7.5 19H10M16.5 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM16.5 10v11M16.5 15.5H19M16.5 19H19"
      />
    </Svg>
  )
}

export default React.memo(MultiKeysIcon)
