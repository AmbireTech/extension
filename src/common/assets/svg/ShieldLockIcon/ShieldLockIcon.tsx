import React from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { SHIELD_PATH, getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

interface Props extends Omit<SvgProps, 'strokeWidth'> {
  width?: number
  height?: number
  props?: SvgProps
}

const ShieldLockIcon: React.FC<Props> = ({ width = 64, height = 68, color, ...rest }) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <Path
        d={`${SHIELD_PATH}M9.5 11.5h5a1 1 0 0 1 1 1V15a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1v-2.5a1 1 0 0 1 1-1ZM10.5 11.5V10a1.5 1.5 0 0 1 3 0v1.5`}
        stroke={color || theme.successDecorative}
        strokeWidth={getGlyphStrokeWidth(24, width)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export default React.memo(ShieldLockIcon)
