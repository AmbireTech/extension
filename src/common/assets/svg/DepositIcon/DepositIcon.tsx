import React from 'react'
import Svg, { G, Path, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

interface Props extends Omit<SvgProps, 'strokeWidth'> {
  width?: number
  height?: number
}

const DepositIcon: React.FC<Props> = ({ width = 24, height = 24, color }) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox="0 0 16 16">
      <G fill="none">
        <G
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke={color || theme.iconPrimary}
          strokeWidth={getGlyphStrokeWidth(16)}
        >
          <Path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="m6.146 11.017 1.856-2.012 1.856 2.012"
          />
          <Path strokeLinecap="round" d="M8.002 14V9.005" />
          <Path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M3.784 9.989H1.999V2h12v7.989h-1.772"
          />
          <Path d="M2.012 5.508h11.981" />
        </G>
        <Path d="M0 16V0h16v16z" />
      </G>
    </Svg>
  )
}

export default React.memo(DepositIcon)
