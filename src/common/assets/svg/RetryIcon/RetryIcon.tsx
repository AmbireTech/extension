import React, { FC, memo } from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { COUNTERCLOCKWISE_ARROW_PATH, getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

const RetryIcon: FC<Omit<SvgProps, 'strokeWidth'>> = ({ width = 16, height = 16, color }) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none">
      <Path
        d={COUNTERCLOCKWISE_ARROW_PATH}
        stroke={color || theme.iconPrimary}
        strokeWidth={getGlyphStrokeWidth(24, width)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export default memo(RetryIcon)
