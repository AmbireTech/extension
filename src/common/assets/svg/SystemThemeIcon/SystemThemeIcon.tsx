import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { CIRCLE_PATH, getGlyphStrokeWidth } from '@common/assets/svg/glyphs'

import useTheme from '@common/hooks/useTheme'

const SystemThemeIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} fill="none" viewBox="0 0 24 24" {...rest}>
      <Path
        d={CIRCLE_PATH}
        stroke={color || theme.iconPrimary}
        strokeWidth={getGlyphStrokeWidth(24, width)}
      />
      <Path fill={color || theme.iconPrimary} d="M12 4a8 8 0 1 0 0 16Z" />
    </Svg>
  )
}

export default React.memo(SystemThemeIcon)
