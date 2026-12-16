import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { ARROW_RIGHT_PATH, getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

interface Props extends Omit<SvgProps, 'strokeWidth'> {}

const LeftPointerArrowIcon: React.FC<Props> = ({
  color,
  width = 26.849,
  height = 23.001,
  ...props
}) => {
  const { theme } = useTheme()
  return (
    // The arrow of the design's icon set, on its 24 grid cropped to the arrow
    <Svg width={width} height={height} viewBox="4 5 16 14" {...props}>
      <Path
        d={ARROW_RIGHT_PATH}
        fill="none"
        stroke={color || theme.iconPrimary}
        strokeLinecap="round"
        strokeLinejoin="round"
        // The 16 wide view box is cut from the 24 grid
        strokeWidth={getGlyphStrokeWidth(24, (Number(width) * 24) / 16)}
      />
    </Svg>
  )
}

export default React.memo(LeftPointerArrowIcon)
