import React, { FC } from 'react'
import { G, Path, Svg, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'

import useTheme from '@common/hooks/useTheme'

const NewsletterIcon: FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  return (
    <Svg viewBox="-2.25 -2.25 30 26.4" width={width} height={height} {...rest}>
      <G
        fill="none"
        stroke={color || theme.iconPrimary}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={getGlyphStrokeWidth(30, width)}
      >
        <Path d="M.75 6.75c0-4.2 2.4-6 6-6h12c3.6 0 6 1.8 6 6v8.4c0 4.2-2.4 6-6 6h-12" />
        <Path d="m18.75 7.35-3.756 3a3.8 3.8 0 0 1-4.5 0l-3.744-3" />
        <Path d="M.75 16.35h7.2" />
        <Path d="M.75 11.55h3.6" />
      </G>
    </Svg>
  )
}

export default React.memo(NewsletterIcon)
