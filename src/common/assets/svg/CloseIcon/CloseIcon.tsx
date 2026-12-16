import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { CLOSE_PATH, CLOSE_VIEW_BOX, getCroppedGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

interface Props extends Omit<SvgProps, 'strokeWidth' | 'strokeLinecap'> {
  width?: number
  height?: number
}

const CloseIcon: React.FC<Props> = ({ width = 14, height = 14, color, ...rest }) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox={CLOSE_VIEW_BOX} {...rest}>
      <Path
        d={CLOSE_PATH}
        fill="none"
        stroke={color || theme.iconPrimary}
        strokeLinecap="round"
        strokeWidth={getCroppedGlyphStrokeWidth(width)}
      />
    </Svg>
  )
}

export default CloseIcon
