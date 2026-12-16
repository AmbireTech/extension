import React from 'react'
import { ColorValue } from 'react-native'
import Svg, { G, Path, Rect, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'

const ArrowRightIcon: React.FC<
  Omit<SvgProps, 'strokeWidth'> & {
    containerColor?: ColorValue
  }
> = ({ width = 32, height = 32, color, containerColor, ...props }) => {
  return (
    <Svg width={width} height={height} viewBox="0 0 32 32" {...props}>
      <G transform="translate(-1225 976) rotate(-90)">
        <Rect
          width={32}
          height={32}
          rx={16}
          transform="translate(944 1225)"
          fill={containerColor || '#fff'}
        />
        <G transform="translate(970 1231) rotate(90)">
          <Rect width={20} height={20} transform="translate(20 0) rotate(90)" fill="none" />
          <G transform="translate(4.358 4.07)">
            <Path
              d="M4,0,0,4M0,4,4,8M0,4H10.037"
              transform="translate(10.679 9.93) rotate(180)"
              fill="none"
              stroke={color || '#000'}
              strokeLinecap="round"
              strokeLinejoin="round"
              // The arrow is a 20 icon inside the 32 circle, so it takes the line of a 20 icon
              // The arrow is drawn on a 20 grid inside the 32 box
              strokeWidth={getGlyphStrokeWidth(20, (Number(width) * 20) / 32)}
            />
          </G>
        </G>
      </G>
    </Svg>
  )
}

export default React.memo(ArrowRightIcon)
