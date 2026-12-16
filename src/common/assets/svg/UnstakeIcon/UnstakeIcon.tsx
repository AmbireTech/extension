import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth, TRAY_ARROW_DOWN_PATH } from '@common/assets/svg/glyphs'

import useTheme from '@common/hooks/useTheme'

interface Props extends Omit<SvgProps, 'strokeWidth'> {
  width?: number
  height?: number
}

const UnstakeIcon: React.FC<Props> = ({ width = 28, height = 28, color }) => {
  const { theme } = useTheme()
  const strokeColor = color || theme.iconPrimary

  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none">
      <Path
        d={TRAY_ARROW_DOWN_PATH}
        stroke={strokeColor}
        strokeWidth={getGlyphStrokeWidth(24, width)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export default React.memo(UnstakeIcon)
