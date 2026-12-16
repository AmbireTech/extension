import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'

import useTheme from '@common/hooks/useTheme'

// Drawn edge to edge on the 24 grid, so the box adds the usual margins and the line follows it

interface Props extends Omit<SvgProps, 'strokeWidth'> {
  width?: number
  height?: number
}

const WithdrawIcon: React.FC<Props> = ({ width = 30, height = 30, color }) => {
  const { theme } = useTheme()
  const strokeColor = color || theme.iconPrimary

  return (
    <Svg width={width} height={height} viewBox="-1.25 -1.5 26.5 26.5" fill="none">
      <Path
        d="M12 11v6M9.5 14.5 12 17l2.5-2.5"
        stroke={strokeColor}
        strokeWidth={getGlyphStrokeWidth(26.5, width)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M17.5 12V17C17.5 18.3807 16.3807 19.5 15 19.5H9C7.61929 19.5 6.5 18.3807 6.5 17V12"
        stroke={strokeColor}
        strokeWidth={getGlyphStrokeWidth(26.5, width)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M6 12C3.79086 12 2 10.2091 2 8C2 5.79086 3.79086 4 6 4H18C20.2091 4 22 5.79086 22 8C22 10.2091 20.2091 12 18 12"
        stroke={strokeColor}
        strokeWidth={getGlyphStrokeWidth(26.5, width)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export default React.memo(WithdrawIcon)
