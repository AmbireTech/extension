import React from 'react'
import Svg, { Path } from 'react-native-svg'

import {
  CHEVRON_RIGHT_PATH,
  getCroppedGlyphStrokeWidth,
  HORIZONTAL_CHEVRON_VIEW_BOX
} from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'
import { LegendsSvgProps } from '@legends/types/svg'

interface Props extends Omit<LegendsSvgProps, 'strokeWidth'> {
  width?: number
  height?: number
}

const ChevronRightIcon: React.FC<Props> = ({ width = 7, height = 12, color, ...rest }) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox={HORIZONTAL_CHEVRON_VIEW_BOX} {...rest}>
      <Path
        d={CHEVRON_RIGHT_PATH}
        fill="none"
        stroke={color || theme.iconPrimary}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={getCroppedGlyphStrokeWidth(height)}
      />
    </Svg>
  )
}

export default React.memo(ChevronRightIcon)
