import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Controller } from 'react-hook-form'
import { Animated as RNAnimated, Pressable, View } from 'react-native'
import { KeyboardController } from 'react-native-keyboard-controller'
import Animated from 'react-native-reanimated'

import { isValidPassword } from '@ambire-common/services/validations'
import AmbireLogoWithBackgroundAndLogotype from '@common/assets/svg/AmbireLogoWithBackgroundAndLogotype'
import LockIcon from '@common/assets/svg/LockIcon'
import Button from '@common/components/Button'
import InputPassword from '@common/components/InputPassword'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import { CURRENT_PASSWORD_AUTOFILL_PROPS } from '@common/constants/textInput'
import useBiometrics from '@common/hooks/useBiometrics'
import useBiometricsAvailability from '@common/hooks/useBiometricsAvailability'
import useController from '@common/hooks/useController'
import useNavigation from '@common/hooks/useNavigation'
import useTheme from '@common/hooks/useTheme'
import useWindowSize from '@common/hooks/useWindowSize'
import useKeyStoreUnlock from '@common/modules/keystore/hooks/useKeyStoreUnlock'
import useUnlockAnimation from '@common/modules/keystore/hooks/useUnlockAnimation'
import backgroundImage from '@common/modules/keystore/images/background.png'
import alert from '@common/services/alert'
import eventBus from '@common/services/event/eventBus'
import spacings from '@common/styles/spacings'
import { BORDER_RADIUS_PRIMARY } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import text from '@common/styles/utils/text'
import {
  MobileLayoutContainer,
  MobileLayoutWrapperMainContent
} from '@mobile/components/MobileLayoutWrapper'
import { REVEAL_UNLOCK_SCREEN_EVENT } from '@mobile/constants/splashScreen'

const OVERLAY_STYLE = {
  position: 'absolute',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  zIndex: 100
} as const

const measureInWindow = (view: View | null) =>
  new Promise<{ y: number; height: number } | null>((resolve) => {
    if (!view) {
      resolve(null)
      return
    }
    view.measureInWindow((_x, y, _width, height) => resolve({ y, height }))
  })

const KeyStoreUnlockScreen = () => {
  const { navigate } = useNavigation()
  const screenRef = useRef<View>(null)
  const cardLogoRef = useRef<View>(null)
  // A biometric unlock on open runs behind the splash, where there is no animation to wait for
  const isUnlockScreenRevealedRef = useRef(false)
  const {
    isUnlockAnimationRunning,
    showUnlockOverlay,
    nonLogoOpacity,
    overlayLogoStyle,
    startUnlockAnimation,
    resetUnlockAnimation,
    handleUnlocked
  } = useUnlockAnimation()

  const onUnlocked = useCallback(() => {
    if (isUnlockScreenRevealedRef.current) {
      handleUnlocked()
      return
    }

    navigate('/', { replace: true })
  }, [handleUnlocked, navigate])

  const { control, handleSubmit, errors, passwordFieldError, disableSubmit, handleUnlock } =
    useKeyStoreUnlock({ onUnlocked })
  const { t } = useTranslation()

  const { hasKeystoreRecovery } = useController('EmailVaultController').state
  const {
    state: { statuses, errorMessage, isPasswordUnlockRequired },
    dispatch: keystoreDispatch
  } = useController('KeystoreController')
  const { theme } = useTheme()
  const { height } = useWindowSize()

  const { isLoading, getBiometricsSecret } = useBiometrics()
  const {
    canUnlockWithBiometrics: canUseBiometrics,
    BiometricsIcon,
    biometricsAuthLabel
  } = useBiometricsAvailability()

  const [unlockMethod, setUnlockMethod] = useState<'biometrics' | 'password' | null>(null)
  const [initialCheckDone, setInitialCheckDone] = useState(false)

  const handleBiometricsPrompt = useCallback(async () => {
    try {
      const biometricsSecret = await getBiometricsSecret()
      // No secret means the user cancelled, failed, or the OS locked biometrics out after too many
      // attempts. The password is the only way in then, so don't leave a dead prompt on screen.
      if (!biometricsSecret) {
        setUnlockMethod('password')
        return
      }

      keystoreDispatch({
        type: 'method',
        params: {
          method: 'unlockWithSecret',
          args: ['biometrics', biometricsSecret]
        }
      })
    } catch (e) {
      setUnlockMethod('password')
      console.log('Biometrics: Authentication failed or cancelled', e)
      // User cancelled or authentication failed (SecureStore throws/rejects on failure with requireAuthentication)
      // We don't need to do much here, the OS already showed the error/prompt.
    }
  }, [getBiometricsSecret, keystoreDispatch])

  useEffect(() => {
    // Until the device capability is known, `canUseBiometrics` reads false - deciding then would
    // flash the password field and raise the keyboard before the biometric prompt
    if (unlockMethod || isLoading) return

    if (canUseBiometrics) {
      setUnlockMethod('biometrics')
    } else {
      setUnlockMethod('password')
    }
  }, [canUseBiometrics, isLoading])

  // On open, the biometric prompt is shown over the splash. Once it has not worked out -
  // cancelled, failed, or the unlock itself threw - the user needs this screen to try again
  // or to switch to the password. `ERROR` covers the throws that set no `errorMessage`.
  const hasUnlockFailed = statuses.unlockWithSecret === 'ERROR' || !!errorMessage

  useEffect(() => {
    if (unlockMethod !== 'password' && !hasUnlockFailed) return

    isUnlockScreenRevealedRef.current = true
    eventBus.emit(REVEAL_UNLOCK_SCREEN_EVENT)
  }, [unlockMethod, hasUnlockFailed])

  // The overlay logo starts where the card logo is, so it reads as the same logo moving to the center
  const getCardLogoOffsetY = useCallback(async () => {
    const [screen, cardLogo] = await Promise.all([
      measureInWindow(screenRef.current),
      measureInWindow(cardLogoRef.current)
    ])
    if (!screen || !cardLogo) return undefined

    return cardLogo.y + cardLogo.height / 2 - (screen.y + screen.height / 2)
  }, [])

  const onUnlockPress = useCallback(async () => {
    const cardLogoOffsetY = await getCardLogoOffsetY()
    KeyboardController.dismiss().catch((e) => console.error('Failed to dismiss the keyboard', e))
    startUnlockAnimation(cardLogoOffsetY)

    await handleSubmit(
      (data) => {
        handleUnlock(data)
      },
      () => {
        resetUnlockAnimation()
      }
    )()
  }, [getCardLogoOffsetY, handleSubmit, handleUnlock, resetUnlockAnimation, startUnlockAnimation])

  const handleUnlockPress = useCallback(() => {
    onUnlockPress().catch((e) => {
      console.error('Failed to unlock', e)
      resetUnlockAnimation()
    })
  }, [onUnlockPress, resetUnlockAnimation])

  useEffect(() => {
    if (!isLoading && !initialCheckDone) {
      setInitialCheckDone(true)
      if (canUseBiometrics) {
        setUnlockMethod('biometrics')
        handleBiometricsPrompt().catch(() => {})
      }
    }
  }, [isLoading, canUseBiometrics, initialCheckDone, handleBiometricsPrompt, getBiometricsSecret])

  return (
    <View ref={screenRef} style={flexbox.flex1}>
      <MobileLayoutContainer>
        <MobileLayoutWrapperMainContent withScroll>
          <View style={{ height: height < 700 ? 260 : 324, ...spacings.mbSm }}>
            <View
              style={{
                height: '100%',
                borderRadius: BORDER_RADIUS_PRIMARY,
                overflow: 'hidden',
                ...flexbox.center
              }}
            >
              <RNAnimated.Image
                source={
                  typeof backgroundImage === 'number' ? backgroundImage : { uri: backgroundImage }
                }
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
              <RNAnimated.View
                style={[
                  flexbox.directionRow,
                  flexbox.alignCenter,
                  height < 700 ? spacings.mbXl : spacings.mb3Xl,
                  { opacity: nonLogoOpacity }
                ]}
              >
                <Text fontSize={20} weight="semiBold" color="#fff" appearance="primaryText">
                  {t('Welcome Back')}
                </Text>
                <LockIcon width={24} height={24} color="#fff" style={spacings.mlTy} />
              </RNAnimated.View>
              <View ref={cardLogoRef} collapsable={false}>
                <AmbireLogoWithBackgroundAndLogotype
                  color={isUnlockAnimationRunning ? theme.primaryText : '#fff'}
                  style={spacings.mbXl}
                />
              </View>
              <RNAnimated.View style={{ opacity: nonLogoOpacity }}>
                <Text weight="medium" color="#B9BFC9" style={text.center}>
                  {t('Easy and secure self-custody for the\nEthereum ecosystem')}
                </Text>
              </RNAnimated.View>
            </View>
          </View>

          <RNAnimated.View style={[flexbox.flex1, { opacity: nonLogoOpacity }]}>
            <Animated.View style={flexbox.flex1} />
            {unlockMethod === 'password' && (
              <>
                {!!isPasswordUnlockRequired && (
                  <Text
                    fontSize={14}
                    weight="medium"
                    appearance="secondaryText"
                    style={[text.center, spacings.mbSm]}
                  >
                    {t(
                      'Enter your password to finish a security update. Biometric unlock will be available right after.'
                    )}
                  </Text>
                )}
                <Controller
                  control={control}
                  render={({ field: { onChange, onBlur, value } }) => (
                    <InputPassword
                      {...CURRENT_PASSWORD_AUTOFILL_PROPS}
                      testID="passphrase-field"
                      onBlur={onBlur}
                      placeholder={t('Enter your password')}
                      autoFocus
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
                      onSubmitEditing={handleUnlockPress}
                      error={passwordFieldError}
                      containerStyle={{ ...spacings.mb, width: '100%' }}
                    />
                  )}
                  name="password"
                />
                <Button
                  testID="button-unlock"
                  disabled={disableSubmit}
                  hasBottomSpacing={false}
                  text={t('Unlock')}
                  onPress={handleUnlockPress}
                />
                <Animated.View style={flexbox.flex1} />
                {!!hasKeystoreRecovery && (
                  <Button
                    text={t('Forgot extension password?')}
                    type="ghost2"
                    hasBottomSpacing={false}
                    onPress={() => alert('Coming soon!')}
                    style={spacings.mtSm}
                    textStyle={{ textDecorationLine: 'underline' }}
                  />
                )}
                {canUseBiometrics && (
                  <Button
                    text={t('Unlock with {{biometricsAuthLabel}}', { biometricsAuthLabel })}
                    type="secondary"
                    hasBottomSpacing={false}
                    onPress={() => {
                      setUnlockMethod('biometrics')
                      handleBiometricsPrompt().catch(() => {})
                    }}
                    style={spacings.mtSm}
                    childrenPosition="left"
                  >
                    <BiometricsIcon
                      width={24}
                      height={24}
                      color={theme.primaryText}
                      style={spacings.mrSm}
                    />
                  </Button>
                )}
              </>
            )}
            {unlockMethod === 'biometrics' && (
              <>
                <View style={[flexbox.alignCenter, flexbox.justifyCenter, flexbox.flex1]}>
                  <Pressable
                    style={{
                      width: 80,
                      height: 80,
                      ...flexbox.center,
                      borderRadius: 50,
                      backgroundColor: theme.secondaryBackground
                    }}
                    onPress={() => {
                      handleBiometricsPrompt().catch(() => {})
                    }}
                  >
                    <BiometricsIcon width={72} height={72} color={theme.iconPrimary} />
                  </Pressable>
                </View>
                <Animated.View style={flexbox.flex1} />
                <Button
                  text={t('Unlock with password')}
                  type="secondary"
                  hasBottomSpacing={false}
                  onPress={() => setUnlockMethod('password')}
                />
              </>
            )}
          </RNAnimated.View>
        </MobileLayoutWrapperMainContent>
      </MobileLayoutContainer>

      {showUnlockOverlay && (
        <View style={[OVERLAY_STYLE, flexbox.center, { backgroundColor: theme.primaryBackground }]}>
          <RNAnimated.View style={overlayLogoStyle}>
            <AmbireLogoWithBackgroundAndLogotype color={theme.primaryText} style={spacings.mbXl} />
          </RNAnimated.View>
        </View>
      )}
    </View>
  )
}

export default React.memo(KeyStoreUnlockScreen)
