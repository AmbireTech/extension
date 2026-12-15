import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import {
  CHEVRON_UP_PATH,
  GLYPH_STROKE_WIDTH,
  VERTICAL_CHEVRON_VIEW_BOX
} from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

interface Props extends Omit<SvgProps, 'strokeWidth'> {
  width?: number
  height?: number
}

const UpArrowIcon: React.FC<Props> = ({ width = 15, height = 9, color }) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox={VERTICAL_CHEVRON_VIEW_BOX}>
      <Path
        d={CHEVRON_UP_PATH}
        fill="none"
        stroke={color || theme.iconPrimary}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={GLYPH_STROKE_WIDTH}
      />
    </Svg>
  )
}

export default React.memo(UpArrowIcon)
