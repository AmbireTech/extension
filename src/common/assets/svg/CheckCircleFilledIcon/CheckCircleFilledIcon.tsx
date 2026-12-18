import React from 'react'
import { ColorValue } from 'react-native'
import Svg, { Circle, G, Path, SvgProps } from 'react-native-svg'

import {
  CHECK_PATH,
  getContainedGlyphTransform,
  GLYPH_STROKE_WIDTH
} from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

const CHECK_TRANSFORM = getContainedGlyphTransform(12, 12, 24).transform

const CheckCircleFilledIcon: React.FC<
  Omit<SvgProps, 'strokeWidth'> & {
    checkColor?: ColorValue
  }
> = ({ width = 18, height = 18, checkColor, color, ...props }) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" {...props}>
      <Circle cx="12" cy="12" r="12" fill={color || theme.successDecorative} />
      <G transform={CHECK_TRANSFORM}>
        <Path
          d={CHECK_PATH}
          fill="none"
          stroke={checkColor || theme.primaryBackground}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={GLYPH_STROKE_WIDTH}
        />
      </G>
    </Svg>
  )
}

export default React.memo(CheckCircleFilledIcon)
