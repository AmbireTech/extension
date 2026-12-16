import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

const NoEntryIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 18,
  height = 18,
  color,
  ...props
}) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...props}>
      <Path
        d="M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M5.65 5.65l12.7 12.7"
        stroke={color || theme.iconTertiary}
        strokeWidth={getGlyphStrokeWidth(24, width)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export default React.memo(NoEntryIcon)
