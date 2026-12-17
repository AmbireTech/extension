import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { TRAY_ARROW_DOWN_PATH, getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

interface Props extends Omit<SvgProps, 'strokeWidth'> {
  width?: number
  height?: number
}

const ActivityReceiveIcon: React.FC<Props> = ({ width = 20, height = 20, color }) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none">
      <Path
        d={TRAY_ARROW_DOWN_PATH}
        stroke={color || theme.iconTertiary}
        strokeWidth={getGlyphStrokeWidth(24, width)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export default React.memo(ActivityReceiveIcon)
