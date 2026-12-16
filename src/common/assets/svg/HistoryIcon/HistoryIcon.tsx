import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import {
  CLOCK_HANDS_PATH,
  COUNTERCLOCKWISE_ARROW_PATH,
  getGlyphStrokeWidth
} from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

const HistoryIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <Path
        d={`${COUNTERCLOCKWISE_ARROW_PATH}${CLOCK_HANDS_PATH}`}
        stroke={color || theme.iconPrimary}
        strokeWidth={getGlyphStrokeWidth(24, width)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export default React.memo(HistoryIcon)
