import React, { FC } from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'

import useTheme from '@common/hooks/useTheme'

const NetworkStatusIcon: FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 32,
  height = 32,
  color
}) => {
  const { theme } = useTheme()

  return (
    <Svg
      width={width}
      height={height}
      stroke={color || theme.iconPrimary}
      strokeLinecap="round"
      viewBox="0 0 24 24"
      strokeLinejoin="round"
      strokeWidth={getGlyphStrokeWidth(24, width)}
    >
      <Path d="M7 18v-4M12 18v-8M17 18V6" />
    </Svg>
  )
}

export default NetworkStatusIcon
