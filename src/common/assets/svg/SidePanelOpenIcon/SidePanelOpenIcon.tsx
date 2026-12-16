import React from 'react'
import Svg, { Path, Rect, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth, SIDE_PANEL_PATH } from '@common/assets/svg/glyphs'

import useTheme from '@common/hooks/useTheme'

const SidePanelOpenIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 24,
  height = 24,
  color,
  ...rest
}) => {
  const { theme } = useTheme()

  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <Path
        d="M8.12757 14L6 12L8.12757 10M6 12H11"
        stroke={color || theme.iconPrimary}
        strokeWidth={getGlyphStrokeWidth(24, width)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        strokeLinejoin="round"
        d={SIDE_PANEL_PATH}
        stroke={color || theme.iconPrimary}
        strokeWidth={getGlyphStrokeWidth(24, width)}
        strokeLinecap="round"
      />
      <Rect
        strokeLinejoin="round"
        x={3}
        y={5}
        width={18}
        height={14}
        rx={2}
        stroke={color || theme.iconPrimary}
        strokeWidth={getGlyphStrokeWidth(24, width)}
      />
    </Svg>
  )
}

export default React.memo(SidePanelOpenIcon)
