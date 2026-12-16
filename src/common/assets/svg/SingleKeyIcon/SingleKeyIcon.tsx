import React, { FC } from 'react'
import { Path, Svg, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth, KEY_PATH } from '@common/assets/svg/glyphs'

import useTheme from '@common/hooks/useTheme'

const SingleKeyIcon: FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 16,
  height = 16,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <Path
        strokeLinejoin="round"
        strokeWidth={getGlyphStrokeWidth(24, width)}
        d={KEY_PATH}
        stroke={color || theme.iconPrimary}
        strokeLinecap="round"
      />
    </Svg>
  )
}

export default React.memo(SingleKeyIcon)
