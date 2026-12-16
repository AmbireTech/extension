import React from 'react'
import Svg, { Circle, G, Path, SvgProps } from 'react-native-svg'

import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

const ClockIcon: React.FC<Omit<SvgProps, 'strokeWidth'>> = ({
  width = 16,
  height = 16,
  color,
  ...rest
}) => {
  const { theme } = useTheme()
  return (
    <Svg width={width} height={height} viewBox="-1.06 -1.06 18.12 18.12" {...rest}>
      <G transform="translate(-738 -182)">
        <Path
          d="M34.894,33.646l-2.48-1.48a1.772,1.772,0,0,1-.784-1.376V27.51"
          transform="translate(714.371 158.49)"
          fill="none"
          stroke={color || theme.iconPrimary}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={getGlyphStrokeWidth(18.12, width)}
        />
        <G
          strokeLinecap="round"
          strokeLinejoin="round"
          transform="translate(738 182)"
          fill="none"
          stroke={color}
          strokeWidth={getGlyphStrokeWidth(18.12, width)}
        >
          <Circle cx="8" cy="8" r="8" stroke="none" />
          <Circle cx="8" cy="8" r="7.25" />
        </G>
      </G>
    </Svg>
  )
}

export default React.memo(ClockIcon)
