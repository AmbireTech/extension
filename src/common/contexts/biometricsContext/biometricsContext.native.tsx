import { hexlify } from 'ethers'
import { BlurView } from 'expo-blur'
import * as LocalAuthentication from 'expo-local-authentication'
import React, { createContext, useCallback, useEffect, useMemo, useState } from 'react'
import { Platform, StyleSheet, View } from 'react-native'

import { EntropyGenerator } from '@ambire-common/libs/entropyGenerator/entropyGenerator'
import AboveSheetsOverlay from '@common/components/AboveSheetsOverlay'
import { captureException } from '@common/config/analytics/CrashAnalytics'
import { useTranslation } from '@common/config/localization/localization'
import useController from '@common/hooks/useController'
import useExtraEntropy from '@common/hooks/useExtraEntropy'
import useIsAppFocused from '@common/hooks/useIsAppFocused'
import useTheme from '@common/hooks/useTheme'
import useToast from '@common/hooks/useToast'
import { getDeviceSupportedAuthTypesLabel } from '@common/services/device'
import { playHaptic } from '@common/services/haptics'
import { secureStorage } from '@common/services/storage'
import { hexToRgba } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import { Portal } from '@gorhom/portal'

import { DEVICE_SECURITY_LEVEL, DEVICE_SUPPORTED_AUTH_TYPES } from './constants'
import { biometricsContextDefaults, BiometricsContextReturnType } from './types'

export const BIOMETRICS_SECRET_KEY = 'biometricsSecret_v2'

const BiometricsContext = createContext<BiometricsContextReturnType>(biometricsContextDefaults)

// expo-secure-store reports a dismissed prompt through the message, not a code: "User canceled the
// operation." on iOS and "User canceled the authentication" on Android.
const isUserCancelledBiometrics = (error: any): boolean =>
  typeof error?.message === 'string' && error.message.includes('User canceled')

const capitalize = (value: string): string => `${value.charAt(0).toUpperCase()}${value.slice(1)}`

const BiometricsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { t } = useTranslation()
  const { addToast } = useToast()
  const { theme, themeType } = useTheme()
  const isAppFocused = useIsAppFocused()
  const { getExtraEntropy } = useExtraEntropy()
  const {
    state: { isUnlocked, hasBiometricsSecret }
  } = useController('KeystoreController')

  const [deviceSecurityLevel, setDeviceSecurityLevel] = useState<DEVICE_SECURITY_LEVEL>(
    biometricsContextDefaults.deviceSecurityLevel
  )
  const [deviceSupportedAuthTypes, setDeviceSupportedAuthTypes] = useState<
    DEVICE_SUPPORTED_AUTH_TYPES[]
  >(biometricsContextDefaults.deviceSupportedAuthTypes)
  const [deviceSupportedAuthTypesLabel, setDeviceSupportedAuthTypesLabel] = useState<string>(
    biometricsContextDefaults.deviceSupportedAuthTypesLabel
  )
  const [hasBiometricsHardware, setHasBiometricsHardware] = useState<null | boolean>(
    biometricsContextDefaults.hasBiometricsHardware
  )
  const [isEnrolled, setIsEnrolled] = useState<boolean>(biometricsContextDefaults.isEnrolled)
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [isAuthInProcess, setIsAuthInProcess] = useState(false)

  // When the app becomes focused, we can stop the "auth in process" suppression after a small delay.
  // This ensures that all transitions (like navigation after setup) have completed before the blur
  // is allowed to show again.
  useEffect(() => {
    let timer: NodeJS.Timeout
    if (isAppFocused && isAuthInProcess) {
      timer = setTimeout(() => {
        setIsAuthInProcess(false)
      }, 500)
    }
    return () => {
      if (timer) clearTimeout(timer)
    }
  }, [isAppFocused, isAuthInProcess])

  useEffect(() => {
    ;(async () => {
      try {
        const hasHardware = await LocalAuthentication.hasHardwareAsync()
        setHasBiometricsHardware(hasHardware)
      } catch {
        // Assume device doesn't have biometrics hardware, that's fine.
      }

      try {
        const enrolled = await LocalAuthentication.isEnrolledAsync()
        setIsEnrolled(enrolled)
      } catch {
        // Assume nothing is enrolled, that's fine.
      }

      try {
        const securityLevel = await LocalAuthentication.getEnrolledLevelAsync()
        const validSecurityLevels = Object.values(DEVICE_SECURITY_LEVEL) as number[]
        setDeviceSecurityLevel(
          validSecurityLevels.includes(securityLevel)
            ? (securityLevel as unknown as DEVICE_SECURITY_LEVEL)
            : DEVICE_SECURITY_LEVEL.NONE
        )
      } catch {
        // Assume the lowest device security level (the default one), that's fine.
      }

      try {
        const deviceAuthTypes =
          (await LocalAuthentication.supportedAuthenticationTypesAsync()) as unknown as DEVICE_SUPPORTED_AUTH_TYPES[]
        setDeviceSupportedAuthTypes(deviceAuthTypes)
        setDeviceSupportedAuthTypesLabel(getDeviceSupportedAuthTypesLabel(deviceAuthTypes))
      } catch {
        // Fallback with defaults, that's fine.
      }

      setIsLoading(false)
    })().catch(() => {})
    // Run once on mount — hardware capabilities and enrollment don't change
    // during a session and don't need to re-query on auth status changes.
  }, [])

  const authenticate = useCallback(async () => {
    setIsAuthInProcess(true)
    try {
      const { success } = await LocalAuthentication.authenticateAsync({
        promptMessage: t('Confirm your identity'),
        biometricsSecurityLevel: 'strong' // android only
      })

      return success
    } catch (e) {
      addToast(t('Authentication attempt failed.') as string, { type: 'error' })
      playHaptic('error')
      return false
    }
  }, [addToast, t])

  const saveBiometricsSecret = useCallback(async () => {
    setIsAuthInProcess(true)

    let biometricsSecret: string
    try {
      // This secret unlocks the main key just like the password does, so it is generated the
      // same way the extension generates its biometrics secret - through the EntropyGenerator,
      // which mixes user-driven entropy into the random bytes instead of trusting the platform
      // randomness alone.
      biometricsSecret = hexlify(new EntropyGenerator().generateRandomBytes(32, getExtraEntropy()))
    } catch (e) {
      // Unlike the plain randomBytes() this replaced, EntropyGenerator can throw - so without this
      // the toggle would silently do nothing while isAuthInProcess stayed set.
      captureException(e)
      addToast(t('Could not turn on biometrics unlock. Please try again.') as string, {
        type: 'error'
      })

      return null
    }

    // on iOS secureStorage.set does not trigger the biometric prompt
    // so we need to trigger it manually
    if (Platform.OS === 'ios') {
      const success = await authenticate()
      if (!success) return null

      await secureStorage.remove(BIOMETRICS_SECRET_KEY)
    }

    try {
      await secureStorage.set(BIOMETRICS_SECRET_KEY, biometricsSecret)
      return biometricsSecret
    } catch (e) {
      return null
    }
  }, [authenticate, getExtraEntropy, addToast, t])

  const getBiometricsSecret = useCallback(
    async (promptMessage?: string) => {
      setIsAuthInProcess(true)
      try {
        return await secureStorage.get(
          BIOMETRICS_SECRET_KEY,
          promptMessage || t('Confirm your identity')
        )
      } catch (e) {
        // Dismissing the prompt is the user's own doing, but anything else - most often the lock out
        // after too many failed scans - would drop them on the password screen with no explanation.
        if (!isUserCancelledBiometrics(e)) {
          addToast(
            t('{{biometrics}} is currently unavailable. Enter your password to continue.', {
              // The Android labels are lowercase ("fingerprint"), but this one starts a sentence
              biometrics: capitalize(deviceSupportedAuthTypesLabel || t('biometrics'))
            }) as string,
            { type: 'warning' }
          )
        }

        return null
      }
    },
    [t, addToast, deviceSupportedAuthTypesLabel]
  )

  const removeBiometricsSecret = useCallback(async () => {
    await secureStorage.remove(BIOMETRICS_SECRET_KEY)
  }, [])

  const showOverlay = !isAppFocused && isUnlocked && hasBiometricsSecret && !isAuthInProcess

  return (
    <BiometricsContext.Provider
      value={useMemo(
        () => ({
          isLoading,
          hasBiometricsHardware,
          isEnrolled,
          deviceSecurityLevel,
          deviceSupportedAuthTypes,
          deviceSupportedAuthTypesLabel,
          authenticate,
          saveBiometricsSecret,
          getBiometricsSecret,
          removeBiometricsSecret
        }),
        [
          isLoading,
          hasBiometricsHardware,
          isEnrolled,
          deviceSecurityLevel,
          deviceSupportedAuthTypes,
          deviceSupportedAuthTypesLabel,
          authenticate,
          saveBiometricsSecret,
          getBiometricsSecret,
          removeBiometricsSecret
        ]
      )}
    >
      <View style={flexbox.flex1}>
        {children}
        {showOverlay && (
          <Portal hostName="global">
            {/* Over the open sheets too, which present in their own window */}
            <AboveSheetsOverlay>
              <BlurView
                intensity={80}
                tint={themeType}
                style={[
                  StyleSheet.absoluteFill,
                  { backgroundColor: hexToRgba(theme.neutral800, 0.4), zIndex: 1000 }
                ]}
              />
            </AboveSheetsOverlay>
          </Portal>
        )}
      </View>
    </BiometricsContext.Provider>
  )
}

export { BiometricsContext, BiometricsProvider }
