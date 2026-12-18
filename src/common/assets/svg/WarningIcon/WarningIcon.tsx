import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { EXCLAMATION_PATH, getGlyphStrokeWidth } from '@common/assets/svg/glyphs'

import useTheme from '@common/hooks/useTheme'

const WarningIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  const iconColor = color || theme.iconPrimary
  const strokeWidth = getGlyphStrokeWidth(24, width)

  return (
    <Svg width={width} height={height} fill="none" viewBox="0 0 24 24" {...rest}>
      <Path
        stroke={iconColor}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={strokeWidth}
        d="M12 21.41H5.94c-3.47 0-4.92-2.48-3.24-5.51l3.12-5.62L8.76 5c1.78-3.21 4.7-3.21 6.48 0l2.94 5.29 3.12 5.62c1.68 3.03.22 5.51-3.24 5.51H12v-.01Z"
      />
      {/* The triangle's middle sits low, so the mark does too */}
      <Path
        stroke={iconColor}
        strokeLinecap="round"
        strokeWidth={strokeWidth}
        d={EXCLAMATION_PATH}
        transform="translate(0 1)"
      />
    </Svg>
  )
}

export default React.memo(WarningIcon)
