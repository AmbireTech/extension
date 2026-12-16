import React, { useEffect, useMemo, useState } from 'react'
import { Animated, Easing, StyleProp, ViewStyle } from 'react-native'
import { Circle, Svg } from 'react-native-svg'

import { isWeb } from '@common/config/env'
import useTheme from '@common/hooks/useTheme'

import styles from './styles'

const VIEWBOX_SIZE = 40
const STROKE_WIDTH = 4
const RADIUS = (VIEWBOX_SIZE - STROKE_WIDTH) / 2
const CIRCUMFERENCE = 2 * Math.PI * RADIUS
// The arc covers about a quarter of the ring, as on the design's loader
const ARC_LENGTH = CIRCUMFERENCE * 0.26
const ROTATION_DURATION_MS = 1100

/** The default loader: an accent arc turning on a faint accent ring, sized by `style` */
const RingSpinner = ({ style }: { style?: StyleProp<ViewStyle> }) => {
  const { theme } = useTheme()
  const [rotation] = useState(() => new Animated.Value(0))

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(rotation, {
        toValue: 1,
        duration: ROTATION_DURATION_MS,
        easing: Easing.linear,
        useNativeDriver: !isWeb
      })
    )
    loop.start()

    return () => loop.stop()
  }, [rotation])

  const rotate = useMemo(
    () => rotation.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }),
    [rotation]
  )

  return (
    <Animated.View style={[styles.spinner, style, { transform: [{ rotate }] }]}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${VIEWBOX_SIZE} ${VIEWBOX_SIZE}`}>
        <Circle
          cx={VIEWBOX_SIZE / 2}
          cy={VIEWBOX_SIZE / 2}
          r={RADIUS}
          stroke={theme.accentTint}
          strokeWidth={STROKE_WIDTH}
          fill="none"
        />
        <Circle
          cx={VIEWBOX_SIZE / 2}
          cy={VIEWBOX_SIZE / 2}
          r={RADIUS}
          stroke={theme.primaryAccent}
          strokeWidth={STROKE_WIDTH}
          strokeLinecap="round"
          strokeDasharray={`${ARC_LENGTH} ${CIRCUMFERENCE}`}
          fill="none"
        />
      </Svg>
    </Animated.View>
  )
}

export default React.memo(RingSpinner)
