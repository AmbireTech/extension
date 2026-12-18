import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { EXCLAMATION_PATH, getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

const ErrorIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  const iconColor = color || theme.iconPrimary
  const strokeWidth = getGlyphStrokeWidth(24, width)

  return (
    <Svg width={width} height={height} fill="none" viewBox="0 0 24 24" {...rest}>
      <Path
        stroke={iconColor}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={strokeWidth}
        d="M21.08 8.58v6.84c0 1.12-.6 2.16-1.57 2.73l-5.94 3.43c-.97.56-2.17.56-3.15 0l-5.94-3.43a3.15 3.15 0 0 1-1.57-2.73V8.58c0-1.12.6-2.16 1.57-2.73l5.94-3.43c.97-.56 2.17-.56 3.15 0l5.94 3.43c.97.57 1.57 1.6 1.57 2.73Z"
      />
      <Path
        stroke={iconColor}
        strokeLinecap="round"
        strokeWidth={strokeWidth}
        d={EXCLAMATION_PATH}
      />
    </Svg>
  )
}

export default React.memo(ErrorIcon)
