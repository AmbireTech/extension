import React, { useCallback, useEffect } from 'react'
import { Pressable } from 'react-native'
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming
} from 'react-native-reanimated'

import Text from '@common/components/Text'
import useTheme from '@common/hooks/useTheme'
import { DISABLED_OPACITY } from '@common/styles/utils/common'
import { playHaptic } from '@common/services/haptics'

import getStyles, { SWITCH_ANIMATION_DURATION, SWITCH_KNOB_TRAVEL } from './styles'
import { ToggleProps } from './Toggle'

// Lets a finger slightly off the 31 tall switch still hit it
const HIT_SLOP = { top: 8, bottom: 8, left: 4, right: 4 }

const Toggle = ({
  isOn,
  onToggle,
  label,
  labelProps,
  style,
  disabled,
  children,
  testID
}: ToggleProps) => {
  const { theme, styles } = useTheme(getStyles)
  const progress = useSharedValue(isOn ? 1 : 0)
  const switchOff = String(theme.switchOff)
  const switchOn = String(theme.switchOn)

  useEffect(() => {
    progress.set(withTiming(isOn ? 1 : 0, { duration: SWITCH_ANIMATION_DURATION }))
  }, [isOn, progress])

  const trackAnimatedStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.get(), [0, 1], [switchOff, switchOn])
  }))
  const knobAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: progress.get() * SWITCH_KNOB_TRAVEL }]
  }))

  // After onToggle, so turning the haptics setting on ticks and turning it off stays silent
  const handlePress = useCallback(() => {
    onToggle(!isOn)
    playHaptic('selection')
  }, [isOn, onToggle])

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled}
      hitSlop={HIT_SLOP}
      accessibilityRole="switch"
      accessibilityState={{ checked: isOn, disabled }}
      testID={testID}
      style={[styles.container, disabled && { opacity: DISABLED_OPACITY }, style]}
    >
      <Animated.View style={[styles.track, trackAnimatedStyle]}>
        <Animated.View style={[styles.knob, knobAnimatedStyle]}>{children}</Animated.View>
      </Animated.View>
      {!!label && (
        <Text style={styles.label} {...labelProps}>
          {label}
        </Text>
      )}
    </Pressable>
  )
}

export default React.memo(Toggle)
