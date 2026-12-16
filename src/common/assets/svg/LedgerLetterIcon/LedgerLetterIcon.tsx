import React from 'react'
import Svg, { Circle, Path, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'

import useTheme from '@common/hooks/useTheme'

const LedgerLetterIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()

  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <Circle
        cx="12"
        cy="12"
        r="9"
        stroke={color || theme.iconPrimary}
        strokeWidth={getGlyphStrokeWidth(24, width)}
      />
      <Path
        stroke={color || theme.iconPrimary}
        strokeWidth={getGlyphStrokeWidth(24, width)}
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9.75 7.75h-2v2M14.25 7.75h2v2M9.75 16.25h-2v-2M14.25 16.25h2v-2M11 10.75v2.5h2.25"
      />
    </Svg>
  )
}

export default React.memo(LedgerLetterIcon)
