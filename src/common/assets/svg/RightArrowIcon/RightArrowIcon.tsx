import React from 'react'
import Svg, { Path } from 'react-native-svg'

import {
  CHEVRON_RIGHT_PATH,
  GLYPH_STROKE_WIDTH,
  HORIZONTAL_CHEVRON_VIEW_BOX
} from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'
import { LegendsSvgProps } from '@legends/types/svg'

interface Props extends Omit<LegendsSvgProps, 'strokeWidth'> {
  width?: number
  height?: number
}

const RightArrowIcon: React.FC<Props> = ({ width = 8, height = 15, color, ...rest }) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox={HORIZONTAL_CHEVRON_VIEW_BOX} {...rest}>
      <Path
        d={CHEVRON_RIGHT_PATH}
        fill="none"
        stroke={color || theme.iconPrimary}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={GLYPH_STROKE_WIDTH}
      />
    </Svg>
  )
}

export default React.memo(RightArrowIcon)
