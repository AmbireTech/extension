import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

/** Two people, the icon of the public (regular) accounts */
const PublicAccountsIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <Path
        d="M5.5 7.5a4 4 0 1 0 8 0a4 4 0 1 0-8 0M3 20.5c1.2-3.4 3.6-5 6.5-5s5.3 1.6 6.5 5M16 3.9a4 4 0 0 1 0 7.2M18.5 15.9c1.2.8 2 2.2 2.5 4.6"
        stroke={color || theme.iconPrimary}
        strokeWidth={getGlyphStrokeWidth(24, width)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export default React.memo(PublicAccountsIcon)
