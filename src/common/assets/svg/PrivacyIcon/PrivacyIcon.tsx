import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { PRIVACY_SHIELD_PATH, getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

const PrivacyIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 26,
  height = 26,
  color
}) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none">
      <Path
        d={PRIVACY_SHIELD_PATH}
        stroke={color || theme.iconPrimary}
        strokeWidth={getGlyphStrokeWidth(24, width)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export default React.memo(PrivacyIcon)
