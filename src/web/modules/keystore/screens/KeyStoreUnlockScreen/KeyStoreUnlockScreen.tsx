import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Controller } from 'react-hook-form'
import { Animated, Easing, TouchableOpacity, View } from 'react-native'

import { isValidPassword } from '@ambire-common/services/validations'
import AmbireLogoWithBackgroundAndLogotype from '@common/assets/svg/AmbireLogoWithBackgroundAndLogotype'
import FingerprintIcon from '@common/assets/svg/FingerprintIcon'
import InvisibilityIcon from '@common/assets/svg/InvisibilityIcon'
import LockIcon from '@common/assets/svg/LockIcon'
import VisibilityIcon from '@common/assets/svg/VisibilityIcon'
import Button from '@common/components/Button'
import FatToggle from '@common/components/FatToggle'
import {
  createGlobalTooltipDataSet,
  GLOBAL_TOOLTIP_REFRESH_EVENT
} from '@common/components/GlobalTooltip'
import InputPassword from '@common/components/InputPassword'
import LayoutWrapper from '@common/components/LayoutWrapper'
import Spinner from '@common/components/Spinner'
import Text from '@common/components/Text'
import { isWeb } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import useBiometrics from '@common/hooks/useBiometrics'
import useController from '@common/hooks/useController'
import useNavigation from '@common/hooks/useNavigation'
import useTheme from '@common/hooks/useTheme'
import useToast from '@common/hooks/useToast'
import useKeyStoreUnlock from '@common/modules/keystore/hooks/useKeyStoreUnlock'
import backgroundImage from '@common/modules/keystore/images/background.png'
import { ROUTES } from '@common/modules/router/constants/common'
import { syncSessionStorage } from '@common/services/storage'
import spacings from '@common/styles/spacings'
import { BORDER_RADIUS_PRIMARY } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import text from '@common/styles/utils/text'
import { openInternalPageInTab } from '@common/utils/links/links'
import { getUiType } from '@common/utils/uiType'
import { IS_FIREFOX } from '@web/constants/common'
import { SKIP_AUTO_BIOMETRICS_PROMPT_ONCE } from '@web/modules/keystore/constants'

import getStyles from './styles'

const FOOTER_BUTTON_HIT_SLOP = { top: 10, bottom: 15 }
const LOGO_CENTER_SLIDE_DELAY = 40
const UNLOCK_TRANSITION_DURATION = 300
const LOGO_CENTER_TRANSITION_DURATION = 500
const LOGO_CENTER_OFFSET_Y = 60
const OVERLAY_LOGO_PULSE_DURATION = 850
const OVERLAY_LOGO_FADE_IN_DURATION = 180
const MIN_UNLOCK_ANIMATION_DURATION = 1600

const KeyStoreUnlockScreen = () => {
  const { navigate } = useNavigation()
  const [isUnlockAnimationRunning, setIsUnlockAnimationRunning] = useState(false)
  const [showUnlockOverlay, setShowUnlockOverlay] = useState(false)
  const [nonLogoOpacity] = useState(() => new Animated.Value(1))
  const [logoTranslateY] = useState(() => new Animated.Value(-LOGO_CENTER_OFFSET_Y))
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
    logoTranslateY.setValue(-LOGO_CENTER_OFFSET_Y)
    overlayLogoOpacity.setValue(0)
    overlayLogoPulseOpacity.setValue(1)
  }, [logoTranslateY, nonLogoOpacity, overlayLogoOpacity, overlayLogoPulseOpacity])

  const startUnlockAnimation = useCallback(() => {
    if (isUnlockAnimationRunningRef.current) return
    unlockAnimationStartedAtRef.current = Date.now()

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
  }, [logoTranslateY, nonLogoOpacity, overlayLogoOpacity, overlayLogoPulseOpacity])

  const handleUnlocked = useCallback(() => {
    if (unlockNavigationTimeoutRef.current) {
      clearTimeout(unlockNavigationTimeoutRef.current)
    }

    const animationStartedAt = unlockAnimationStartedAtRef.current ?? Date.now()
    const elapsed = Date.now() - animationStartedAt
    const remaining = Math.max(0, MIN_UNLOCK_ANIMATION_DURATION - elapsed)

    unlockNavigationTimeoutRef.current = setTimeout(() => {
      unlockNavigationTimeoutRef.current = null
      navigate('/')
    }, remaining)
  }, [navigate])

  const { control, handleSubmit, errors, passwordFieldError, disableSubmit, handleUnlock } =
    useKeyStoreUnlock({ onUnlocked: handleUnlocked })
  const { t } = useTranslation()
  const { addToast } = useToast()
  const { styles } = useTheme(getStyles)
  const {
    state: { isPrivacyModeEnabled },
    dispatch: walletStateDispatch
  } = useController('WalletStateController')
  const { hasKeystoreRecovery } = useController('EmailVaultController').state
  const {
    state: { statuses, errorMessage, hasBiometricsSecret, isUnlocked },
    dispatch: keystoreDispatch
  } = useController('KeystoreController')
  const { requestWindow } = useController('RequestsController').state
  const { theme } = useTheme()
  const { hasBiometricsHardware, getBiometricsSecret } = useBiometrics()
  const { isPopup, isTab } = getUiType()
  const [unlockMethod, setUnlockMethod] = useState<'biometrics' | 'password' | null>(null)
  const [hasAutoPromptedBiometrics, setHasAutoPromptedBiometrics] = useState(false)
  const [isBiometricsPromptPending, setIsBiometricsPromptPending] = useState(false)
  const [isBiometricsUnlockInProgress, setIsBiometricsUnlockInProgress] = useState(false)
  const [shouldSkipAutoPrompt] = useState(() => {
    const shouldSkip = syncSessionStorage.get(SKIP_AUTO_BIOMETRICS_PROMPT_ONCE) === 'true'
    if (shouldSkip) syncSessionStorage.remove(SKIP_AUTO_BIOMETRICS_PROMPT_ONCE)
    return shouldSkip
  })

  const onUnlockPress = useCallback(() => {
    startUnlockAnimation()

    void handleSubmit(
      (data) => {
        handleUnlock(data)
      },
      () => {
        resetUnlockAnimation()
      }
    )()
  }, [handleSubmit, handleUnlock, resetUnlockAnimation, startUnlockAnimation])

  const canUseBiometrics = !!hasBiometricsSecret && !!hasBiometricsHardware

  const shouldUseTabForBiometrics = IS_FIREFOX && isPopup
  const isBiometricsUnlockLoading =
    isBiometricsPromptPending || (unlockMethod === 'biometrics' && isBiometricsUnlockInProgress)

  const openBiometricsInTab = useCallback(async () => {
    await openInternalPageInTab({
      route: ROUTES.keyStoreUnlock,
      shouldCloseCurrentWindow: !isTab,
      windowId: requestWindow?.windowProps?.createdFromWindowId
    })
  }, [isTab, requestWindow?.windowProps?.createdFromWindowId])

  const handleBiometricsPrompt = useCallback(async () => {
    if (shouldUseTabForBiometrics) {
      await openBiometricsInTab()
      return false
    }

    if (isBiometricsPromptPending || statuses.unlockWithSecret === 'LOADING') return false

    setIsBiometricsPromptPending(true)
    const biometricsSecret = await getBiometricsSecret()
    setIsBiometricsPromptPending(false)

    if (!biometricsSecret) {
      setIsBiometricsUnlockInProgress(false)
      return false
    }

    setIsBiometricsUnlockInProgress(true)
    keystoreDispatch({
      type: 'method',
      params: {
        method: 'unlockWithSecret',
        args: ['biometrics', biometricsSecret]
      }
    })

    return true
  }, [
    getBiometricsSecret,
    isBiometricsPromptPending,
    keystoreDispatch,
    openBiometricsInTab,
    shouldUseTabForBiometrics,
    statuses.unlockWithSecret
  ])

  // Refresh tooltip content when privacy mode changes while tooltip is active
  useEffect(() => {
    if (!isWeb) return

    const event = new CustomEvent(GLOBAL_TOOLTIP_REFRESH_EVENT)
    window.dispatchEvent(event)
  }, [isPrivacyModeEnabled])

  useEffect(() => {
    if (unlockMethod) return

    setUnlockMethod(canUseBiometrics ? 'biometrics' : 'password')
  }, [canUseBiometrics, unlockMethod])

  useEffect(() => {
    if (
      !canUseBiometrics ||
      unlockMethod !== 'biometrics' ||
      hasAutoPromptedBiometrics ||
      shouldSkipAutoPrompt
    )
      return

    setHasAutoPromptedBiometrics(true)
    handleBiometricsPrompt().catch((e) => {
      console.log('failed to open biometrics prompt', e)
    })
  }, [
    canUseBiometrics,
    handleBiometricsPrompt,
    hasAutoPromptedBiometrics,
    shouldSkipAutoPrompt,
    unlockMethod
  ])

  useEffect(() => {
    if (isUnlocked) return

    if (statuses.unlockWithSecret === 'LOADING') {
      startUnlockAnimation()
      return
    }

    if (statuses.unlockWithSecret === 'ERROR') {
      setIsBiometricsUnlockInProgress(false)
      resetUnlockAnimation()
    }
  }, [isUnlocked, resetUnlockAnimation, startUnlockAnimation, statuses.unlockWithSecret])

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

  return (
    <LayoutWrapper style={styles.panel}>
      <View
        style={{
          height: 324,
          width: '100%',
          ...spacings.phSm,
          marginBottom: canUseBiometrics ? 42 : 56
        }}
      >
        <View
          style={{
            width: '100%',
            height: '100%',
            borderRadius: BORDER_RADIUS_PRIMARY,
            overflow: 'hidden',
            ...flexbox.center
          }}
        >
          <Animated.Image
            source={{ uri: backgroundImage }}
            style={{
              opacity: nonLogoOpacity,
              width: '100%',
              height: '100%',
              position: 'absolute',
              objectFit: 'fill',
              top: 0,
              left: 0,
              zIndex: -1
            }}
          />
          <Animated.View style={{ opacity: nonLogoOpacity }}>
            <View
              style={[
                { width: '100%' },
                flexbox.directionRow,
                flexbox.justifySpaceBetween,
                flexbox.alignCenter,
                spacings.phSm,
                spacings.mb3Xl
              ]}
            >
              <View
                dataSet={createGlobalTooltipDataSet({
                  id: `privacy-mode`,
                  content: t(`Balances: ${isPrivacyModeEnabled ? 'Hidden' : 'Visible'}`)
                })}
              >
                <FatToggle
                  isOn={!isPrivacyModeEnabled}
                  onToggle={() =>
                    walletStateDispatch({
                      type: 'method',
                      params: {
                        method: 'togglePrivacyMode',
                        args: []
                      }
                    })
                  }
                  width={44}
                  height={24}
                  style={spacings.mr0}
                >
                  {!isPrivacyModeEnabled ? (
                    <VisibilityIcon width={18} height={18} />
                  ) : (
                    <InvisibilityIcon width={18} height={18} />
                  )}
                </FatToggle>
              </View>
              <View style={[flexbox.directionRow, flexbox.alignCenter]}>
                <Text fontSize={20} weight="semiBold" color="#fff" appearance="primaryText">
                  {t('Welcome Back')}
                </Text>
                <LockIcon width={24} height={24} color="#fff" style={spacings.mlTy} />
              </View>
              <View style={{ width: 44, height: 24 }} />
            </View>
          </Animated.View>
          <AmbireLogoWithBackgroundAndLogotype
            color={isUnlockAnimationRunning ? theme.primaryText : '#fff'}
            style={spacings.mbXl}
          />
          <Animated.View style={{ opacity: nonLogoOpacity }}>
            <Text weight="medium" color="#B9BFC9" style={text.center}>
              {t('Easy and secure self-custody for the\nEthereum ecosystem')}
            </Text>
          </Animated.View>
        </View>
      </View>
      <Animated.View style={[styles.container, { opacity: nonLogoOpacity }]}>
        {unlockMethod === 'biometrics' && canUseBiometrics && (
          <View style={styles.biometricsContainer}>
            <TouchableOpacity
              testID="button-unlock-biometrics-icon"
              activeOpacity={0.85}
              style={styles.biometricsIconButton}
              disabled={isBiometricsUnlockLoading}
              onPress={() => {
                handleBiometricsPrompt().catch((e) => {
                  addToast(`failed to open biometrics prompt`)
                  console.log('failed to open biometrics prompt', e)
                })
              }}
            >
              {isBiometricsUnlockLoading ? (
                <Spinner variant="black" style={{ width: 64, height: 64 }} />
              ) : (
                <FingerprintIcon width={64} height={64} color={theme.iconPrimary} />
              )}
            </TouchableOpacity>
            <Button
              type="secondary"
              style={styles.switchButton}
              hasBottomSpacing={false}
              text={t('Unlock with password')}
              disabled={isBiometricsUnlockLoading}
              onPress={() => setUnlockMethod('password')}
            />
          </View>
        )}

        {unlockMethod === 'password' && (
          <>
            <Controller
              control={control}
              render={({ field: { onChange, onBlur, value } }) => (
                <InputPassword
                  testID="passphrase-field"
                  onBlur={onBlur}
                  placeholder={t('Enter your password')}
                  autoFocus={isWeb}
                  inputStyle={{ height: 54 }} // 56-2px border
                  inputWrapperStyle={{ backgroundColor: theme.secondaryBackground, height: 56 }}
                  onChangeText={(val: string) => {
                    onChange(val)
                    if (errorMessage) {
                      keystoreDispatch({
                        type: 'method',
                        params: {
                          method: 'resetErrorState',
                          args: []
                        }
                      })
                    }
                  }}
                  isValid={!errors.password && isValidPassword(value)}
                  value={value}
                  onSubmitEditing={onUnlockPress}
                  error={passwordFieldError}
                  containerStyle={{ ...spacings.mb, width: '100%' }}
                />
              )}
              name="password"
            />
            <Button
              testID="button-unlock"
              disabled={disableSubmit}
              style={{ width: '100%', marginBottom: 0 }}
              text={t('Unlock')}
              onPress={onUnlockPress}
            />

            {canUseBiometrics && (
              <Button
                type="secondary"
                hasBottomSpacing={false}
                style={[styles.switchButton, spacings.mt]}
                text={t('Unlock with biometrics')}
                onPress={() => {
                  handleBiometricsPrompt().catch((e) => {
                    addToast(`failed to open biometrics prompt`)
                    console.log('failed to open biometrics prompt', e)
                  })
                }}
                childrenPosition="left"
              >
                <FingerprintIcon
                  width={20}
                  height={20}
                  color={theme.primaryText}
                  style={spacings.mrSm}
                />
              </Button>
            )}

            {hasKeystoreRecovery && !canUseBiometrics && (
              <TouchableOpacity
                onPress={() =>
                  openInternalPageInTab({
                    route: ROUTES.keyStoreEmailRecovery,
                    shouldCloseCurrentWindow: !getUiType().isTab,
                    windowId: requestWindow?.windowProps?.createdFromWindowId
                  })
                }
                style={spacings.mtXl}
                hitSlop={FOOTER_BUTTON_HIT_SLOP}
              >
                <Text weight="medium" appearance="secondaryText" fontSize={14} underline>
                  {t('Forgot extension password?')}
                </Text>
              </TouchableOpacity>
            )}
          </>
        )}
      </Animated.View>

      {showUnlockOverlay && (
        <View
          style={[
            {
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              zIndex: 100,
              backgroundColor: theme.primaryBackground
            },
            flexbox.center
          ]}
        >
          <Animated.View
            style={{
              opacity: Animated.multiply(overlayLogoOpacity, overlayLogoPulseOpacity),
              transform: [{ translateY: logoTranslateY }]
            }}
          >
            <AmbireLogoWithBackgroundAndLogotype
              color={isUnlockAnimationRunning ? theme.primaryText : '#fff'}
              style={spacings.mbXl}
            />
          </Animated.View>
        </View>
      )}
    </LayoutWrapper>
  )
}

export default React.memo(KeyStoreUnlockScreen)
