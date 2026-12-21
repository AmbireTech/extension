import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { CHECK_PATH, getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

/** A check on its own, without a circle */
const CheckIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...props
}) => {
  const { theme } = useTheme()

  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" {...props} fill="none">
      <Path
        d={CHECK_PATH}
        stroke={color || theme.successDecorative}
        strokeWidth={getGlyphStrokeWidth(24, width)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export default React.memo(CheckIcon)
