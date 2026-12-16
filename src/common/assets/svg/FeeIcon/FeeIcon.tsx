import React, { FC } from 'react'
import Svg, { Path, SvgProps } from 'react-native-svg'

import { FUEL_PUMP_PATH, getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

const FeeIcon: FC<Omit<SvgProps, 'strokeWidth'>> = ({ color, width, height, ...rest }) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <Path
        d={FUEL_PUMP_PATH}
        stroke={color || theme.iconPrimary}
        strokeWidth={getGlyphStrokeWidth(24, width)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export default React.memo(FeeIcon)
