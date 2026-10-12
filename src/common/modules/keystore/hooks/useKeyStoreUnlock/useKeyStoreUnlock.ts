import { useCallback, useEffect, useMemo } from 'react'
import { useForm } from 'react-hook-form'

import { DEV_PREFILLED_PASSWORD } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import useDisableNavigatingBack from '@common/hooks/useDisableNavigatingBack'
import useNavigation from '@common/hooks/useNavigation'
import useUnlockAnimation from '@common/modules/keystore/hooks/useUnlockAnimation'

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
    () => statuses.unlockWithSecret !== 'INITIAL' || !!errorMessage,
    [statuses.unlockWithSecret, errorMessage]
  )

  const passwordFieldError = useMemo(() => {
    if (!errors.password) return undefined

    if (passwordFieldValue.length < 8) {
      return t('Please fill in at least 8 characters for password.')
    }

    return errors.password.message || t('Invalid password')
  }, [errors.password, passwordFieldValue.length, t])

  const handleUnlock = useCallback(
    ({ password }: { password: string }) => {
      if (disableSubmit) return

      keystoreDispatch({
        type: 'method',
        params: {
          method: 'unlockWithSecret',
          args: ['password', password]
        }
      })
    },
    [disableSubmit, keystoreDispatch]
  )

  const submitWithUnlockAnimation = useCallback(async () => {
    const logoStartOffsetY = getLogoStartOffsetY ? await getLogoStartOffsetY() : undefined
    onBeforeUnlockAnimation?.()
    startUnlockAnimation(logoStartOffsetY)

    await handleSubmit(
      (data) => {
        handleUnlock(data)
      },
      () => {
        resetUnlockAnimation()
      }
    )()
  }, [
    getLogoStartOffsetY,
    handleSubmit,
    handleUnlock,
    onBeforeUnlockAnimation,
    resetUnlockAnimation,
    startUnlockAnimation
  ])

  /** Submits the password form while playing the unlock animation */
  const onUnlockPress = useCallback(() => {
    submitWithUnlockAnimation().catch((e) => {
      console.error('Failed to unlock', e)
      resetUnlockAnimation()
    })
  }, [resetUnlockAnimation, submitWithUnlockAnimation])

  const unlockAnimation = useMemo(
    () => ({ isUnlockAnimationRunning, showUnlockOverlay, nonLogoOpacity, overlayLogoStyle }),
    [isUnlockAnimationRunning, nonLogoOpacity, overlayLogoStyle, showUnlockOverlay]
  )

  return {
    control,
    handleSubmit,
    watch,
    setError,
    disableSubmit,
    errors,
    passwordFieldError,
    handleUnlock,
    onUnlockPress,
    unlockAnimation
  }
}

export default useKeyStoreUnlock
