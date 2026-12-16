import React, { FC } from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

/**
 * A big four-point star with two small plus-shaped sparks, drawn as an outline in one colour.
 * `SparklesIcon` is the filled brand version with the gradient.
 */
const SparklesOutlineIcon: FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()

  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <Path
        d="M10 4.5 11.6 9a1.5 1.5 0 0 0 .9.9l4.5 1.6-4.5 1.6a1.5 1.5 0 0 0-.9.9L10 18.5 8.4 14a1.5 1.5 0 0 0-.9-.9L3 11.5 7.5 9.9a1.5 1.5 0 0 0 .9-.9ZM18 3v4M16 5h4M18.5 16v3M17 17.5h3"
        stroke={color || theme.iconPrimary}
        strokeWidth={getGlyphStrokeWidth(24, width)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export default React.memo(SparklesOutlineIcon)
