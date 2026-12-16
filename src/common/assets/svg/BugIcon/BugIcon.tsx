import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

const BugIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" {...rest} fill="none">
      <Path
        strokeLinejoin="round"
        stroke={color || theme.iconPrimary}
        strokeLinecap="round"
        strokeWidth={getGlyphStrokeWidth(24, width)}
        d="M7.5 13.65c0-1.12 0-1.68.24-2.1a1.8 1.8 0 0 1 .66-.66c.42-.24.98-.24 2.1-.24h3c1.12 0 1.68 0 2.1.24.27.16.5.39.66.66.24.42.24.98.24 2.1v1.5c0 .84 0 1.25-.07 1.6a3.6 3.6 0 0 1-2.83 2.83c-.35.07-.76.07-1.6.07-.84 0-1.25 0-1.6-.07a3.6 3.6 0 0 1-2.83-2.83c-.07-.35-.07-.76-.07-1.6v-1.5Zm1.8-4.8c0-.84 0-1.26.14-1.59a1.8 1.8 0 0 1 .97-.97c.33-.14.75-.14 1.59-.14.84 0 1.26 0 1.59.14a1.8 1.8 0 0 1 .97.97c.14.33.14.75.14 1.59v1.8H9.3v-1.8Zm2.7 1.8v3.6m2.7-10.8-1.8 2.7m-3.6-2.7 1.8 2.7m-3.6 9H3m18 0h-4.5m2.7-6.3v.9a2.7 2.7 0 0 1-2.7 2.7m2.7 8.1a2.7 2.7 0 0 0-2.7-2.7m-11.7-9v.9a2.7 2.7 0 0 0 2.7 2.7m-2.7 8.1a2.7 2.7 0 0 1 2.7-2.7"
      />
    </Svg>
  )
}

export default React.memo(BugIcon)
