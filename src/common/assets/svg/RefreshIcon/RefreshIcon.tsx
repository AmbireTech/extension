import React, { FC, memo } from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { CLOCKWISE_ARROW_PATH, getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

const RefreshIcon: FC<Omit<SvgProps, 'strokeWidth'>> = ({
  color,
  width = 32,
  height = 32,
  ...rest
}) => {
  const { theme } = useTheme()
  const iconColor = color || theme.iconPrimary
  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <Path
        d={CLOCKWISE_ARROW_PATH}
        stroke={iconColor}
        strokeWidth={getGlyphStrokeWidth(24, width)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export default memo(RefreshIcon)
