import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'

import useTheme from '@common/hooks/useTheme'

/** Curly braces around three dots, a JSON file */
const ImportJsonIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()

  return (
    <Svg width={width} height={height} fill="none" viewBox="0 0 24 24" {...rest}>
      <Path
        d="M8 3.5H7a2 2 0 0 0-2 2v3.75A2.75 2.75 0 0 1 2.25 12 2.75 2.75 0 0 1 5 14.75v3.75a2 2 0 0 0 2 2h1M16 3.5h1a2 2 0 0 1 2 2v3.75A2.75 2.75 0 0 0 21.75 12 2.75 2.75 0 0 0 19 14.75v3.75a2 2 0 0 1-2 2h-1M9.5 12h.01M12 12h.01M14.5 12h.01"
        stroke={color || theme.iconPrimary}
        strokeWidth={getGlyphStrokeWidth(24, width)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export default React.memo(ImportJsonIcon)
