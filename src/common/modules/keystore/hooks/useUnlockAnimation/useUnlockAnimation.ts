import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Animated, Easing } from 'react-native'

import useController from '@common/hooks/useController'
import useNavigation from '@common/hooks/useNavigation'

const LOGO_CENTER_SLIDE_DELAY = 40
const UNLOCK_TRANSITION_DURATION = 300
const LOGO_CENTER_TRANSITION_DURATION = 500
const DEFAULT_LOGO_START_OFFSET_Y = -60
const OVERLAY_LOGO_PULSE_DURATION = 850
const OVERLAY_LOGO_FADE_IN_DURATION = 180
const MIN_UNLOCK_ANIMATION_DURATION = 1600

/**
 * The unlock screen fades out everything but the logo, which slides to the center of an
 * overlay and pulses there until the keystore is unlocked. Navigating away is held back until
 * the animation has run for at least MIN_UNLOCK_ANIMATION_DURATION, so a fast unlock doesn't cut it.
 */
const useUnlockAnimation = () => {
  const { navigate } = useNavigation()
  const {
    state: { isUnlocked, statuses }
  } = useController('KeystoreController')
  const unlockStatus = statuses.unlockWithSecret
  const [isUnlockAnimationRunning, setIsUnlockAnimationRunning] = useState(false)
  const [showUnlockOverlay, setShowUnlockOverlay] = useState(false)
  const [nonLogoOpacity] = useState(() => new Animated.Value(1))
  const [logoTranslateY] = useState(() => new Animated.Value(DEFAULT_LOGO_START_OFFSET_Y))
  const [overlayLogoOpacity] = useState(() => new Animated.Value(0))
  const [overlayLogoPulseOpacity] = useState(() => new Animated.Value(1))
  const isUnlockAnimationRunningRef = useRef(false)
  const unlockAnimationStartedAtRef = useRef<number | null>(null)
  const unlockNavigationTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const resetUnlockAnimation = useCallback(() => {
    if (unlockNavigationTimeoutRef.current) {
      clearTimeout(unlockNavigationTimeoutRef.current)
      unlockNavigationTimeoutRef.current = null
    }
    unlockAnimationStartedAtRef.current = null
    setShowUnlockOverlay(false)
    setIsUnlockAnimationRunning(false)
    isUnlockAnimationRunningRef.current = false
    nonLogoOpacity.setValue(1)
    logoTranslateY.setValue(DEFAULT_LOGO_START_OFFSET_Y)
    overlayLogoOpacity.setValue(0)
    overlayLogoPulseOpacity.setValue(1)
  }, [logoTranslateY, nonLogoOpacity, overlayLogoOpacity, overlayLogoPulseOpacity])

  // `fromOffsetY` is where the overlay logo starts relative to the overlay center, for screens
  // that measure where their logo is instead of relying on the default
  const startUnlockAnimation = useCallback(
    (fromOffsetY?: number) => {
      if (isUnlockAnimationRunningRef.current) return
      unlockAnimationStartedAtRef.current = Date.now()

      logoTranslateY.setValue(fromOffsetY ?? DEFAULT_LOGO_START_OFFSET_Y)
      overlayLogoOpacity.setValue(0)
      overlayLogoPulseOpacity.setValue(1)
      setShowUnlockOverlay(true)
      setIsUnlockAnimationRunning(true)
      isUnlockAnimationRunningRef.current = true

      Animated.parallel([
        Animated.timing(nonLogoOpacity, {
          toValue: 0,
          duration: UNLOCK_TRANSITION_DURATION,
          easing: Easing.bezier(0.22, 1, 0.36, 1),
          useNativeDriver: true
        }),
        Animated.timing(logoTranslateY, {
          toValue: 0,
          duration: LOGO_CENTER_TRANSITION_DURATION,
          delay: LOGO_CENTER_SLIDE_DELAY,
          easing: Easing.bezier(0.16, 1, 0.3, 1),
          useNativeDriver: true
        }),
        Animated.timing(overlayLogoOpacity, {
          toValue: 1,
          duration: OVERLAY_LOGO_FADE_IN_DURATION,
          easing: Easing.bezier(0.22, 1, 0.36, 1),
          useNativeDriver: true
        })
      ]).start()
    },
    [logoTranslateY, nonLogoOpacity, overlayLogoOpacity, overlayLogoPulseOpacity]
  )

  // Replaces rather than pushes, so the unlock screen doesn't stay behind as an entry
  // the user can go back to
  const handleUnlocked = useCallback(() => {
    if (unlockNavigationTimeoutRef.current) {
      clearTimeout(unlockNavigationTimeoutRef.current)
    }

    const animationStartedAt = unlockAnimationStartedAtRef.current ?? Date.now()
    const elapsed = Date.now() - animationStartedAt
    const remaining = Math.max(0, MIN_UNLOCK_ANIMATION_DURATION - elapsed)

    unlockNavigationTimeoutRef.current = setTimeout(() => {
      unlockNavigationTimeoutRef.current = null
      navigate('/', { replace: true })
    }, remaining)
  }, [navigate])

  useEffect(() => {
    if (isUnlocked) return

    if (unlockStatus === 'LOADING') {
      startUnlockAnimation()
      return
    }

    if (unlockStatus === 'ERROR') resetUnlockAnimation()
  }, [isUnlocked, resetUnlockAnimation, startUnlockAnimation, unlockStatus])

  useEffect(() => {
    return () => {
      if (unlockNavigationTimeoutRef.current) {
        clearTimeout(unlockNavigationTimeoutRef.current)
      }
    }
  }, [])

  useEffect(() => {
    if (!showUnlockOverlay) {
      overlayLogoPulseOpacity.setValue(1)
      return
    }

    const pulseDelay = LOGO_CENTER_TRANSITION_DURATION + LOGO_CENTER_SLIDE_DELAY
    let pulseTimeout: ReturnType<typeof setTimeout> | null = null
    let overlayLogoPulse: Animated.CompositeAnimation | null = null

    pulseTimeout = setTimeout(() => {
      overlayLogoPulse = Animated.loop(
        Animated.sequence([
          Animated.timing(overlayLogoPulseOpacity, {
            toValue: 0.65,
            duration: OVERLAY_LOGO_PULSE_DURATION,
            useNativeDriver: true
          }),
          Animated.timing(overlayLogoPulseOpacity, {
            toValue: 1,
            duration: OVERLAY_LOGO_PULSE_DURATION,
            useNativeDriver: true
          })
        ])
      )
      overlayLogoPulse.start()
    }, pulseDelay)

    return () => {
      if (pulseTimeout) {
        clearTimeout(pulseTimeout)
        pulseTimeout = null
      }
      if (overlayLogoPulse) overlayLogoPulse.stop()
      overlayLogoPulseOpacity.setValue(1)
    }
  }, [overlayLogoPulseOpacity, showUnlockOverlay])

  const overlayLogoStyle = useMemo(
    () => ({
      opacity: Animated.multiply(overlayLogoOpacity, overlayLogoPulseOpacity),
      transform: [{ translateY: logoTranslateY }]
    }),
    [logoTranslateY, overlayLogoOpacity, overlayLogoPulseOpacity]
  )

  return {
    isUnlockAnimationRunning,
    showUnlockOverlay,
    nonLogoOpacity,
    overlayLogoStyle,
    startUnlockAnimation,
    resetUnlockAnimation,
    handleUnlocked
  }
}

export default useUnlockAnimation
