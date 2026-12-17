import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import {
  CHEVRON_UP_PATH,
  getCroppedGlyphStrokeWidth,
  VERTICAL_CHEVRON_VIEW_BOX
} from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

interface Props extends Omit<SvgProps, 'strokeWidth'> {
  width?: number
  height?: number
}

const ChevronUpIcon: React.FC<Props> = ({ width = 12, height = 7, color }) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox={VERTICAL_CHEVRON_VIEW_BOX}>
      <Path
        d={CHEVRON_UP_PATH}
        fill="none"
        stroke={color || theme.iconPrimary}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={getCroppedGlyphStrokeWidth(width)}
      />
    </Svg>
  )
}

export default React.memo(ChevronUpIcon)
