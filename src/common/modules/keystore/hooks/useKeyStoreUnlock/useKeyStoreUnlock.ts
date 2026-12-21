import { useCallback, useEffect, useMemo } from 'react'
import { useForm } from 'react-hook-form'

import { isValidPassword } from '@ambire-common/services/validations'
import { captureException } from '@common/config/analytics/CrashAnalytics'
import { DEV_PREFILLED_PASSWORD } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import useDisableNavigatingBack from '@common/hooks/useDisableNavigatingBack'
import useNavigation from '@common/hooks/useNavigation'
import useUnlockAnimation from '@common/modules/keystore/hooks/useUnlockAnimation'
import { playHaptic } from '@common/services/haptics'

export type UseKeyStoreUnlockOptions = {
  /**
   * Where the overlay logo starts relative to the screen center, for screens that measure
   * their logo. Defaults to just above the center.
   */
  getLogoStartOffsetY?: () => Promise<number | undefined>
  /** Runs right before the unlock animation starts on submit, e.g. to dismiss the keyboard */
  onBeforeUnlockAnimation?: () => void
  /**
   * When it returns false, the unlock navigates away right away instead of waiting for the
   * unlock animation, e.g. while the screen is still hidden behind a splash.
   */
  shouldWaitForUnlockAnimation?: () => boolean
}

const useKeyStoreUnlock = ({
  getLogoStartOffsetY,
  onBeforeUnlockAnimation,
  shouldWaitForUnlockAnimation
}: UseKeyStoreUnlockOptions = {}) => {
  const { t } = useTranslation()
  const {
    isUnlockAnimationRunning,
    showUnlockOverlay,
    nonLogoOpacity,
    overlayLogoStyle,
    startUnlockAnimation,
    resetUnlockAnimation,
    handleUnlocked
  } = useUnlockAnimation()

  const { navigate } = useNavigation()
  const {
    state: { isUnlocked, statuses, errorMessage },
    dispatch: keystoreDispatch
  } = useController('KeystoreController')

  const {
    control,
    handleSubmit,
    watch,
    setError,
    formState: { errors }
  } = useForm({
    mode: 'all',
    defaultValues: {
      password: DEV_PREFILLED_PASSWORD
    }
  })

  useDisableNavigatingBack()

  const passwordFieldValue = watch('password')

  useEffect(() => {
    if (errorMessage) setError('password', { message: errorMessage })
  }, [errorMessage, setError])

  // Replaces rather than pushes: the router resolves the route to continue on
  // from `/`, and the unlock screen must not stay behind it as an entry the user
  // can go back to.
  useEffect(() => {
    if (!isUnlocked) return

    if (shouldWaitForUnlockAnimation && !shouldWaitForUnlockAnimation()) {
      navigate('/', { replace: true })
      return
    }

    handleUnlocked()
  }, [navigate, isUnlocked, handleUnlocked, shouldWaitForUnlockAnimation])

  const disableSubmit = useMemo(
    () =>
      statuses.unlockWithSecret !== 'INITIAL' ||
      !!errorMessage ||
      !isValidPassword(passwordFieldValue),
    [statuses.unlockWithSecret, errorMessage, passwordFieldValue]
  )

  const passwordFieldError = useMemo(() => {
    if (!errors.password) return undefined

    if (passwordFieldValue.length < 8) {
      return t('Please fill in at least 8 characters for password.')
    }

    return errors.password.message || t('Invalid password')
  }, [errors.password, passwordFieldValue.length, t])

  // Plays the unlock animation only once the password is actually sent. An empty or too short
  // password is never sent, and after a wrong one the submit stays disabled until the user
  // types again, so neither of them starts the animation or dismisses the keyboard.
  const submitWithUnlockAnimation = useCallback(
    () =>
      handleSubmit(async ({ password }) => {
        // Checked before `disableSubmit`, which is also true for a too short password, so that
        // pressing Enter explains why nothing happened
        if (!isValidPassword(password)) {
          setError('password', { type: 'minLength' })
          playHaptic('error')
          return
        }
        if (disableSubmit) return

        const logoStartOffsetY = getLogoStartOffsetY ? await getLogoStartOffsetY() : undefined
        onBeforeUnlockAnimation?.()
        startUnlockAnimation(logoStartOffsetY)

        keystoreDispatch({
          type: 'method',
          params: {
            method: 'unlockWithSecret',
            args: ['password', password]
          }
        })
      })(),
    [
      disableSubmit,
      getLogoStartOffsetY,
      handleSubmit,
      keystoreDispatch,
      onBeforeUnlockAnimation,
      setError,
      startUnlockAnimation
    ]
  )

  /** Submits the password form while playing the unlock animation */
  const onUnlockPress = useCallback(() => {
    submitWithUnlockAnimation().catch((e) => {
      console.error('Failed to unlock', e)
      captureException(e)
      resetUnlockAnimation()
    })
  }, [resetUnlockAnimation, submitWithUnlockAnimation])

  const unlockAnimation = useMemo(
    () => ({ isUnlockAnimationRunning, showUnlockOverlay, nonLogoOpacity, overlayLogoStyle }),
    [isUnlockAnimationRunning, nonLogoOpacity, overlayLogoStyle, showUnlockOverlay]
  )

  return {
    control,
    disableSubmit,
    errors,
    passwordFieldError,
    onUnlockPress,
    unlockAnimation
  }
}

export default useKeyStoreUnlock
