import React, { memo, useEffect, useState } from 'react'
import { Animated, Easing, EasingFunction, StyleSheet } from 'react-native'

import { isWeb } from '@common/config/env'
import useTheme from '@common/hooks/useTheme'
import { BORDER_RADIUS_CARD, hexToRgba } from '@common/styles/utils/common'

const HIGHLIGHT_BORDER_WIDTH = 2
const HIGHLIGHT_BACKGROUND_OPACITY = 0.2
const PULSE_DIP_OPACITY = 0.4

const FADE_IN_DURATION_MS = 200
const HOLD_DURATION_MS = 250
const PULSE_STEP_DURATION_MS = 300
const FADE_OUT_DURATION_MS = 600

const animateOpacity = (
  opacity: Animated.Value,
  toValue: number,
  duration: number,
  easing: EasingFunction
) => Animated.timing(opacity, { toValue, duration, easing, useNativeDriver: !isWeb })

interface Props {
  /** Called once the highlight has fully faded out, so the row can unmount it */
  onEnd: () => void
}

/**
 * An accent frame that appears over the settings row that a settings search opened, pulses once
 * and fades out. Render it as the last child of the row, it fills the row without changing its
 * layout or taking its touches.
 */
const SettingsSearchHighlight = ({ onEnd }: Props) => {
  const { theme } = useTheme()
  const [opacity] = useState(() => new Animated.Value(0))

  useEffect(() => {
    const animation = Animated.sequence([
      animateOpacity(opacity, 1, FADE_IN_DURATION_MS, Easing.out(Easing.quad)),
      Animated.delay(HOLD_DURATION_MS),
      animateOpacity(opacity, PULSE_DIP_OPACITY, PULSE_STEP_DURATION_MS, Easing.inOut(Easing.quad)),
      animateOpacity(opacity, 1, PULSE_STEP_DURATION_MS, Easing.inOut(Easing.quad)),
      // Slows down as it gets close to invisible, so the end is not noticeable
      animateOpacity(opacity, 0, FADE_OUT_DURATION_MS, Easing.out(Easing.cubic))
    ])
    animation.start(({ finished }) => {
      if (finished) onEnd()
    })

    return () => animation.stop()
  }, [onEnd, opacity])

  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        {
          // The radius of the settings cards it fills
          borderRadius: BORDER_RADIUS_CARD,
          pointerEvents: 'none',
          opacity,
          borderWidth: HIGHLIGHT_BORDER_WIDTH,
          borderColor: theme.primaryAccent,
          backgroundColor: hexToRgba(theme.primaryAccent, HIGHLIGHT_BACKGROUND_OPACITY)
        }
      ]}
    />
  )
}

export default memo(SettingsSearchHighlight)
