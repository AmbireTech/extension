import React from 'react'
import Svg, { Circle, G, Path, SvgProps } from 'react-native-svg'

import { FeeSpeed } from '@ambire-common/interfaces/signAccountOp'
import { getGlyphStrokeWidth } from '@common/assets/svg/glyphs'
import useTheme from '@common/hooks/useTheme'

// Degrees from straight up, spread evenly over the dial from left to right
const NEEDLE_ANGLE_BY_SPEED: Record<FeeSpeed, number> = {
  [FeeSpeed.Slow]: -75,
  [FeeSpeed.Medium]: -25,
  [FeeSpeed.Fast]: 25,
  [FeeSpeed.Ape]: 75
}

const DIAL_CENTER = 12
/** How far the speed dots sit from the center: near the ring, so the needle can be long */
const DOT_DISTANCE = 6.5
const DOT_RADIUS = 0.9
const NEEDLE_HUB_RADIUS = 1.4
/** Pointing up from its hub to just inside the ring, past where the dot of its speed would be */
const NEEDLE_PATH = `M12 4.8L${DIAL_CENTER + NEEDLE_HUB_RADIUS} 12A${NEEDLE_HUB_RADIUS} ${NEEDLE_HUB_RADIUS} 0 1 1 ${DIAL_CENTER - NEEDLE_HUB_RADIUS} 12Z`

/** One dot per speed, where the needle points when that speed is picked */
const SPEED_DOTS = Object.entries(NEEDLE_ANGLE_BY_SPEED).map(([speed, angle]) => {
  const radians = (angle * Math.PI) / 180
  return {
    speed,
    cx: DIAL_CENTER + DOT_DISTANCE * Math.sin(radians),
    cy: DIAL_CENTER - DOT_DISTANCE * Math.cos(radians)
  }
})

type Props = Omit<SvgProps, 'strokeWidth'> & {
  /** Points the needle at this speed. Without it the needle points between fast and ape */
  speed?: FeeSpeed
}

const GaugeIcon: React.FC<Props> = ({ width = 20, height = 24, color, speed, ...rest }) => {
  const { theme } = useTheme()
  const fill = color || theme.iconPrimary
  const needleAngle = speed ? NEEDLE_ANGLE_BY_SPEED[speed] : 45

  return (
    // Cropped to the dial on the sides, so spacing next to the icon is not widened by empty space
    <Svg width={width} height={height} viewBox="2 0 20 24" fill="none" {...rest}>
      {/* The dial is a full circle, so the icon looks centered next to text */}
      <Circle
        cx={DIAL_CENTER}
        cy={DIAL_CENTER}
        r={9}
        stroke={fill}
        strokeWidth={getGlyphStrokeWidth(24, height)}
      />
      {/* The needle takes the place of the dot of the picked speed */}
      {SPEED_DOTS.filter(({ speed: dotSpeed }) => dotSpeed !== speed).map(
        ({ speed: dotSpeed, cx, cy }) => (
          <Circle key={dotSpeed} cx={cx} cy={cy} r={DOT_RADIUS} fill={fill} />
        )
      )}
      {/* The needle, drawn pointing up and turned around the center of the dial */}
      <G transform={`rotate(${needleAngle} ${DIAL_CENTER} ${DIAL_CENTER})`}>
        <Path d={NEEDLE_PATH} fill={fill} />
      </G>
    </Svg>
  )
}

export default React.memo(GaugeIcon)
