import { useCallback, useMemo, useRef } from 'react'
import { View } from 'react-native'
import { KeyboardController } from 'react-native-keyboard-controller'

import type { UseKeyStoreUnlockOptions } from '@common/modules/keystore/hooks/useKeyStoreUnlock/useKeyStoreUnlock'

const measureInWindow = (view: View | null) =>
  new Promise<{ y: number; height: number } | null>((resolve) => {
    if (!view) {
      resolve(null)
      return
    }
    view.measureInWindow((_x, y, _width, height) => resolve({ y, height }))
  })

/**
 * The mobile specifics of the unlock animation, to be passed to `useKeyStoreUnlock`:
 * the overlay logo starts where the card logo is, the keyboard gets out of the way,
 * and an unlock behind the splash screen doesn't wait for an animation nobody sees.
 */
const useMobileUnlockAnimation = () => {
  const screenRef = useRef<View>(null)
  const cardLogoRef = useRef<View>(null)
  // A biometric unlock on open runs behind the splash, where there is no animation to wait for
  const isUnlockScreenRevealedRef = useRef(false)

  const markUnlockScreenRevealed = useCallback(() => {
    isUnlockScreenRevealedRef.current = true
  }, [])

  // The overlay logo starts where the card logo is, so it reads as the same logo moving to the center
  const getLogoStartOffsetY = useCallback(async () => {
    const [screen, cardLogo] = await Promise.all([
      measureInWindow(screenRef.current),
      measureInWindow(cardLogoRef.current)
    ])
    if (!screen || !cardLogo) return undefined

    return cardLogo.y + cardLogo.height / 2 - (screen.y + screen.height / 2)
  }, [])

  const onBeforeUnlockAnimation = useCallback(() => {
    KeyboardController.dismiss().catch((e) => console.error('Failed to dismiss the keyboard', e))
  }, [])

  const shouldWaitForUnlockAnimation = useCallback(() => isUnlockScreenRevealedRef.current, [])

  const unlockAnimationOptions: UseKeyStoreUnlockOptions = useMemo(
    () => ({ getLogoStartOffsetY, onBeforeUnlockAnimation, shouldWaitForUnlockAnimation }),
    [getLogoStartOffsetY, onBeforeUnlockAnimation, shouldWaitForUnlockAnimation]
  )

  return { screenRef, cardLogoRef, markUnlockScreenRevealed, unlockAnimationOptions }
}

export default useMobileUnlockAnimation
