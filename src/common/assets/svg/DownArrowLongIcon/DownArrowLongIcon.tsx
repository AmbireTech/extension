import React, { FC } from 'react'
import { Path, Svg, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

// Drawn edge to edge, so its line is set as for the 16 box it would fill with the usual margins
const STROKE_WIDTH = getGlyphStrokeWidth(16)

const DownArrowLongIcon: FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width,
  height,
  color,
  style = {}
}) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} style={style} viewBox="0 0 12.621 13.5">
      <Path
        fill="none"
        stroke={color || theme.iconPrimary}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={STROKE_WIDTH}
        d="M6.311 12.75v-12M1.061 7.5l5.25 5.25 5.25-5.25"
      />
    </Svg>
  )
}

export default React.memo(DownArrowLongIcon)
