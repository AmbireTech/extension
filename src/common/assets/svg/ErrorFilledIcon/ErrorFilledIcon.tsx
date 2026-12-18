import React from 'react'
import Svg, { G, Path, SvgProps } from 'react-native-svg'

import {
  CLOSE_PATH,
  getContainedGlyphTransform,
  GLYPH_STROKE_WIDTH
} from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

const CLOSE_TRANSFORM = getContainedGlyphTransform(10, 10, 20).transform

const ErrorFilledIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({ width = 14, height = 14 }) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} fill="none" viewBox="0 0 20 20">
      <Path
        d="M34.9,102H29.1a3.475,3.475,0,0,0-2.12.88l-4.1,4.1A3.475,3.475,0,0,0,22,109.1v5.8a3.475,3.475,0,0,0,.88,2.12l4.1,4.1a3.475,3.475,0,0,0,2.12.88h5.8a3.475,3.475,0,0,0,2.12-.88l4.1-4.1A3.475,3.475,0,0,0,42,114.9v-5.8a3.475,3.475,0,0,0-.88-2.12l-4.1-4.1A3.475,3.475,0,0,0,34.9,102Z"
        transform="translate(-22 -102)"
        fill={theme.errorDecorative}
      />
      <G transform={CLOSE_TRANSFORM}>
        <Path
          d={CLOSE_PATH}
          stroke={theme.primaryBackground}
          strokeLinecap="round"
          strokeWidth={GLYPH_STROKE_WIDTH}
        />
      </G>
    </Svg>
  )
}
export default React.memo(ErrorFilledIcon)
