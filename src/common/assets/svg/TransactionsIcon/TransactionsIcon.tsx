import React, { FC } from 'react'
import { G, Path, Svg, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'

import useTheme from '@common/hooks/useTheme'

const TransactionsIcon: FC<Omit<SvgProps, 'strokeWidth'>> = ({ width, height, color, ...rest }) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox="-1.25 -0.94 20 20" {...rest}>
      <G
        strokeLinejoin="round"
        fill="none"
        stroke={color || theme.iconPrimary}
        strokeLinecap="round"
        strokeWidth={getGlyphStrokeWidth(20, width)}
      >
        <Path d="M.75 7.146h14.262L8.75 1.061" />
        <Path d="M16.75 10.977H2.487l6.263 6.084" />
      </G>
    </Svg>
  )
}

export default React.memo(TransactionsIcon)
