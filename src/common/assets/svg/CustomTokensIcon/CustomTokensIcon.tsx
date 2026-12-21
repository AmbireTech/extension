import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { CORNER_BADGE_PLUS_PATH, getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

const CustomTokensIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <Path
        d={`M21 12a9 9 0 1 1-9-9${CORNER_BADGE_PLUS_PATH}M12 8v8M14.5 9.5c-.4-.9-1.3-1.5-2.5-1.5-1.4 0-2.5.7-2.5 1.75S10.6 11.5 12 12s2.5.9 2.5 2-1.1 2-2.5 2c-1.2 0-2.1-.6-2.5-1.5`}
        stroke={color || theme.iconPrimary}
        strokeWidth={getGlyphStrokeWidth(24, width)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export default React.memo(CustomTokensIcon)
