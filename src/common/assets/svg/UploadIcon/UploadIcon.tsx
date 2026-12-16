import React, { FC } from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'

import useTheme from '@common/hooks/useTheme'

const UploadIcon: FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()

  return (
    <Svg fill="none" viewBox="0 0 24 24" width={width} height={height} {...rest}>
      <Path
        strokeLinecap="round"
        strokeLinejoin="round"
        stroke={color || theme.iconPrimary}
        strokeWidth={getGlyphStrokeWidth(24, width)}
        d="M10.2 14.7H6c-1.66 0-3-1.33-3-2.97a2.99 2.99 0 0 1 3-2.97c.35 0 .53 0 .66-.04a.75.75 0 0 0 .4-.26c.09-.1.18-.3.38-.73A5 5 0 0 1 12 4.8a5 5 0 0 1 4.56 2.93c.2.42.3.63.38.73.13.15.22.2.4.26.13.04.3.04.66.04 1.66 0 3 1.33 3 2.97a2.99 2.99 0 0 1-3 2.97h-4.2"
      />
      <Path
        strokeLinejoin="round"
        stroke={color || theme.iconPrimary}
        strokeLinecap="round"
        strokeWidth={getGlyphStrokeWidth(24, width)}
        d="M9.3 11 12 8.4m0 0 2.7 2.6M12 8.4v10.8"
      />
    </Svg>
  )
}

export default React.memo(UploadIcon)
