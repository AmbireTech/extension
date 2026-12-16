import React, { FC, memo } from 'react'
import { Path, Svg, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'

// Drawn nearly edge to edge on its 28 grid, so the box adds the usual margins and the line follows it

const RefreshIcon: FC<Omit<SvgProps, 'strokeWidth'>> = ({
  color = '#E3E6EB',
  width = 32,
  height = 32,
  ...rest
}) => {
  return (
    <Svg width={width} height={height} viewBox="-1.5 -1.5 31 31" fill="none" {...rest}>
      <Path
        strokeLinejoin="round"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={getGlyphStrokeWidth(31, width)}
        d="m9.333 15.167-3.5-3.5-3.5 3.5"
      />
      <Path
        strokeLinejoin="round"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={getGlyphStrokeWidth(31, width)}
        d="M18.083 21.073a8.165 8.165 0 0 1-12.205-7.927M18.667 12.833l3.5 3.5 3.5-3.5"
      />
      <Path
        strokeLinejoin="round"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={getGlyphStrokeWidth(31, width)}
        d="M9.917 6.927a8.167 8.167 0 0 1 12.205 7.927"
      />
    </Svg>
  )
}

export default memo(RefreshIcon)
