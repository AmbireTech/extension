import React, { FC } from 'react'
import { Circle, G, Path, Svg, SvgProps } from 'react-native-svg'

import {
  CLOSE_PATH,
  getContainedGlyphTransform,
  GLYPH_STROKE_WIDTH
} from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

const CLOSE_TRANSFORM = getContainedGlyphTransform(12, 12, 24).transform

const CloseCircleFilledIcon: FC<Omit<SvgProps, 'strokeWidth'>> = ({
  color,
  width = 32,
  height = 32,
  ...props
}) => {
  const { theme } = useTheme()
  return (
    <Svg viewBox="0 0 24 24" width={width} height={height} {...props}>
      <Circle cx="12" cy="12" r="12" fill={color || theme.iconPrimary} />
      <G transform={CLOSE_TRANSFORM}>
        <Path
          d={CLOSE_PATH}
          fill="none"
          stroke={theme.primaryBackground}
          strokeLinecap="round"
          strokeWidth={GLYPH_STROKE_WIDTH}
        />
      </G>
    </Svg>
  )
}

export default React.memo(CloseCircleFilledIcon)
