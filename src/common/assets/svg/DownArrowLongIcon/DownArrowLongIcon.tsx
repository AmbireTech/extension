import React, { FC } from 'react'
import { Path, Svg, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

const DownArrowLongIcon: FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width,
  height,
  color,
  style = {}
}) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} style={style} viewBox="-0.44 -0.75 13.5 15">
      <Path
        fill="none"
        stroke={color || theme.iconPrimary}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={getGlyphStrokeWidth(15)}
        d="M6.311 12.75v-12M1.061 7.5l5.25 5.25 5.25-5.25"
      />
    </Svg>
  )
}

export default React.memo(DownArrowLongIcon)
