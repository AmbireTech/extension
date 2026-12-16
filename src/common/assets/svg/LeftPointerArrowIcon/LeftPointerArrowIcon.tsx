import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { GLYPH_STROKE_WIDTH } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

interface Props extends Omit<SvgProps, 'strokeWidth'> {}

const LeftPointerArrowIcon: React.FC<Props> = ({ color, ...props }) => {
  const { theme } = useTheme()
  return (
    // The arrow of the design's icon set, on its 24 grid cropped to the arrow
    <Svg width="26.849" height="23.001" viewBox="4 5 16 14" {...props}>
      <Path
        d="M5 12h14M13 6l6 6-6 6"
        fill="none"
        stroke={color || theme.iconPrimary}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={GLYPH_STROKE_WIDTH}
      />
    </Svg>
  )
}

export default React.memo(LeftPointerArrowIcon)
