import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

const BellIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  const iconColor = color || theme.iconPrimary

  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" {...rest} fill="none">
      <Path
        stroke={iconColor}
        strokeWidth={getGlyphStrokeWidth(24, width)}
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 2.75V4M12 4C8.82 4 6.25 6.57 6.25 9.75V13.2C6.25 14.1 5.89 14.96 5.26 15.6L4.53 16.33C4.04 16.82 4.39 17.75 5.09 17.75H18.91C19.61 17.75 19.96 16.82 19.47 16.33L18.74 15.6C18.11 14.96 17.75 14.1 17.75 13.2V9.75C17.75 6.57 15.18 4 12 4ZM9.75 17.75C9.75 19.13 10.76 20.25 12 20.25C13.24 20.25 14.25 19.13 14.25 17.75M9.25 9.5C9.25 8.31 10.08 7.31 11.2 7.06"
      />
    </Svg>
  )
}

export default React.memo(BellIcon)
