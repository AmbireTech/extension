import './PrivacyPoolsLoadingTexts.css'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Animated, Easing, View } from 'react-native'

import { getTextTypeStyle } from '@common/components/Text'
import { isWeb } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

/** One shimmer sweep, from outside its text on the left to outside it on the right. */
const SWEEP_MS = 2900
/** The sweep is already this far along as its text fades in, so the band is on its way. */
const SWEEP_HEAD_START_MS = 200
/**
 * How far into the sweep its band has fully left the text. The gradient is three times the text's
 * width and the band spans 36% to 64% of it (see `shimmerStyle` and the CSS), so its trailing edge
 * crosses the text's right edge at 96% of the way.
 */
const SWEEP_EXIT_PROGRESS = 0.96
const FADE_OUT_MS = 380
/**
 * When a text starts fading out, counted from when it appears: just so that it is gone as the
 * band leaves it, the fade starting while the band's brightest part is still on its way out.
 */
const TEXT_DURATION_MS = SWEEP_MS * SWEEP_EXIT_PROGRESS - SWEEP_HEAD_START_MS - FADE_OUT_MS
/** How long each text stays when the shimmer is off (reduced motion). */
const REDUCED_MOTION_TEXT_DURATION_MS = 2600
/** A DOM span reads a bare number as a multiple of the size, so its line height goes in px */
const {
  fontSize: TEXT_FONT_SIZE,
  lineHeight: TEXT_LINE_HEIGHT,
  fontFamily: TEXT_FONT_FAMILY
} = getTextTypeStyle('label')
const FADE_IN_MS = 480
/** How far a text slides while it fades, upwards like a ticker. */
const SLIDE_DISTANCE = 6
/** However soon the wait ends, a text stays up at least this long, so that it can be read */
const MIN_TEXT_VISIBLE_MS = 1000

interface Props {
  /** Whether the wait is over. The text then fades out, once it has been up long enough. */
  isDone: boolean
  /** Called once the text has faded out after the wait */
  onDone: () => void
}

/**
 * Rotating texts shown while a Privacy Pools transfer is being prepared: proving it and pricing
 * it take a while, so this keeps the wait from looking stuck, like an AI assistant's loading
 * texts. Mount it as the wait starts, so every wait starts from the first text, and keep it until
 * `onDone`, so that its last text fades out instead of being cut off.
 *
 * Each text gets one shimmer sweep and fades out as the band leaves it, both timed from the same
 * constants, so the two never drift apart.
 */
const PrivacyPoolsLoadingTexts = ({ isDone, onDone }: Props) => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const [textIndex, setTextIndex] = useState(0)
  const [opacity] = useState(() => new Animated.Value(1))
  const [translateY] = useState(() => new Animated.Value(0))
  // When the current text appeared, as the one before it started fading in
  const textShownAt = useRef(0)

  const texts = useMemo(
    () => [
      t('Doing the cryptographic shuffle…'),
      t('Privacifying your transfer…'),
      t('A little less public. A lot more yours.'),
      t('Keeping your business yours…'),
      t('Minding your own business…'),
      t('Putting your funds on incognito…'),
      t('Cryptifying…')
    ],
    [t]
  )

  const runningAnimation = useRef<Animated.CompositeAnimation | null>(null)
  // Read once: the shimmer's CSS turns it off for the same setting
  const [prefersReducedMotion] = useState(
    () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  )

  /**
   * Fades the current text out upwards, then calls `onFadedOut`. Starting it again stops the
   * fade already running, without calling the stopped one's `onFadedOut`.
   */
  const fadeOutText = useCallback(
    (onFadedOut: () => void) => {
      runningAnimation.current = Animated.parallel([
        Animated.timing(opacity, {
          toValue: 0,
          duration: FADE_OUT_MS,
          easing: Easing.in(Easing.ease),
          useNativeDriver: !isWeb
        }),
        Animated.timing(translateY, {
          toValue: -SLIDE_DISTANCE,
          duration: FADE_OUT_MS,
          easing: Easing.in(Easing.ease),
          useNativeDriver: !isWeb
        })
      ])
      runningAnimation.current.start(({ finished }) => {
        if (finished) onFadedOut()
      })
    },
    [opacity, translateY]
  )

  /** Fades the current text out upwards, then the next one in from below. */
  const showNextText = useCallback(() => {
    fadeOutText(() => {
      setTextIndex((index) => (index + 1) % texts.length)
      translateY.setValue(SLIDE_DISTANCE)
      runningAnimation.current = Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: FADE_IN_MS,
          easing: Easing.out(Easing.ease),
          useNativeDriver: !isWeb
        }),
        Animated.timing(translateY, {
          toValue: 0,
          duration: FADE_IN_MS,
          easing: Easing.out(Easing.ease),
          useNativeDriver: !isWeb
        })
      ])
      runningAnimation.current.start()
    })
  }, [fadeOutText, opacity, texts.length, translateY])

  // Before the timer below, which reads it in the same commit
  useEffect(() => {
    textShownAt.current = Date.now()
  }, [textIndex])

  // Counted from when each text appears, as its sweep starts with it. With no shimmer, a plain timer
  useEffect(() => {
    if (!isDone) {
      const timeoutId = setTimeout(
        showNextText,
        prefersReducedMotion ? REDUCED_MOTION_TEXT_DURATION_MS : TEXT_DURATION_MS
      )

      return () => clearTimeout(timeoutId)
    }

    // Once the wait is over, the text fades out as the ones before it did, as soon as it has been
    // up long enough. A text already fading out to the next one fades out for good instead
    const timeLeft = Math.max(0, MIN_TEXT_VISIBLE_MS - (Date.now() - textShownAt.current))
    const timeoutId = setTimeout(() => fadeOutText(onDone), timeLeft)

    return () => clearTimeout(timeoutId)
  }, [fadeOutText, isDone, onDone, prefersReducedMotion, showNextText, textIndex])

  // Stops a fade still running when it is unmounted
  useEffect(() => () => runningAnimation.current?.stop(), [])

  // A purple band sweeping over the primary text color - black in the light theme, white in the dark
  const shimmerStyle = useMemo(
    () => ({
      // The purple fades in and out over the middle third, so it has no hard edge
      backgroundImage: `linear-gradient(90deg, ${String(theme.primaryText)} 36%, ${String(
        theme.brand
      )} 50%, ${String(theme.primaryText)} 64%)`,
      // Set here rather than in the CSS, so the fade above is timed from the same values
      animationDuration: `${SWEEP_MS}ms`,
      animationDelay: `-${SWEEP_HEAD_START_MS}ms`,
      fontFamily: TEXT_FONT_FAMILY,
      fontSize: TEXT_FONT_SIZE,
      lineHeight: `${TEXT_LINE_HEIGHT}px`
    }),
    [theme.brand, theme.primaryText]
  )

  return (
    <View
      style={[flexbox.directionRow, flexbox.justifyCenter, spacings.pvSm]}
      testID="privacy-pools-loading-texts"
    >
      <Animated.View style={{ opacity, transform: [{ translateY }] }}>
        {/* A DOM span: clipping a moving gradient to the letters needs CSS that RN Text lacks */}
        {/* Keyed by the text, so each one restarts the sweep from the start */}
        <span key={textIndex} className="privacy-pools-shimmer-text" style={shimmerStyle}>
          {texts[textIndex]}
        </span>
      </Animated.View>
    </View>
  )
}

export default React.memo(PrivacyPoolsLoadingTexts)
