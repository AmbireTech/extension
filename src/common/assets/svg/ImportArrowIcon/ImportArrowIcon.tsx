import React from 'react'
import Svg, { Path } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'

import useTheme from '@common/hooks/useTheme'

// The counterpart of ExportIcon: same box, but its arrow points into the box instead of out of it
const ImportArrowIcon: React.FC<any> = ({ width = 24, height = 24, color, ...rest }) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <Path
        d="M16 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10M20 12H9M13 8l-4 4 4 4"
        stroke={color || theme.iconPrimary}
        strokeWidth={getGlyphStrokeWidth(24, width)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export default React.memo(ImportArrowIcon)
