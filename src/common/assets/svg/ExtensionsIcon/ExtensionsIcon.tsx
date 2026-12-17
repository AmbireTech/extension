import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

const ExtensionsIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 22,
  height = 22,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <Path
        d="M4 9a2 2 0 0 1 2-2h3.5v-.5a2 2 0 1 1 4 0V7H15a2 2 0 0 1 2 2v2.5h.5a2 2 0 1 1 0 4H17V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9Z"
        stroke={color || theme.iconPrimary}
        strokeWidth={getGlyphStrokeWidth(24, width)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export default React.memo(ExtensionsIcon)
