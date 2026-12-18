import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { DOOR_ARROW_OUT_PATH, getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

/** An arrow leaving a door, e.g. for taking funds back out */
const ExitIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 28,
  height = 28,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <Path
        d={DOOR_ARROW_OUT_PATH}
        stroke={color || theme.iconPrimary}
        strokeWidth={getGlyphStrokeWidth(24, width)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export default React.memo(ExitIcon)
