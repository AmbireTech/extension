import React, { FC } from 'react'
import { Path, Svg, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth, STAR_PATH } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

/** The star of `StarIcon`, filled: the outline is kept so both stars are the same size */
const StarFilledIcon: FC<Omit<SvgProps, 'strokeWidth'>> = ({
  color,
  width = 16,
  height = 16,
  ...rest
}) => {
  const { theme } = useTheme()
  const iconColor = color || theme.iconPrimary

  return (
    <Svg width={width} height={height} viewBox="0 0 20 20" {...rest}>
      <Path
        strokeLinecap="round"
        strokeLinejoin="round"
        fill={iconColor}
        stroke={iconColor}
        strokeWidth={getGlyphStrokeWidth(20, width)}
        d={STAR_PATH}
      />
    </Svg>
  )
}

export default React.memo(StarFilledIcon)
