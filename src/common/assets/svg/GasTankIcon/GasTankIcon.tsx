import React from 'react'
import Svg, { Circle, Path, SvgProps } from 'react-native-svg'

import { FUEL_PUMP_PATH, getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

interface Props extends Omit<SvgProps, 'strokeWidth'> {
  hasError?: boolean
}

const GasTankIcon: React.FC<Props> = ({
  width = 24,
  height = 24,
  color,
  hasError = false,
  ...rest
}) => {
  const { theme } = useTheme()
  const iconColor = color || theme.iconPrimary
  const strokeWidth = getGlyphStrokeWidth(24, width)
  return (
    <Svg width={width} height={height} viewBox="0 0 24 24" fill="none" {...rest}>
      <Path
        d={FUEL_PUMP_PATH}
        stroke={iconColor}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {hasError && (
        <>
          <Circle cx="18" cy="16" r="6" fill={theme.error200} />
          <Circle cx="18" cy="16" r="3.6" stroke={iconColor} strokeWidth={strokeWidth} />
          <Path
            d="M15.6 18.4l5.09-5.09"
            stroke={iconColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />
        </>
      )}
    </Svg>
  )
}

export default React.memo(GasTankIcon)
