import React, { useEffect, useRef, useState } from 'react'
import { Animated, Keyboard, TouchableOpacity, View } from 'react-native'

import AmbireLogoWithBackgroundAndLogotype from '@common/assets/svg/AmbireLogoWithBackgroundAndLogotype'
import BottomSheet from '@common/components/BottomSheet'
import SheetHeaderRow from '@common/components/BottomSheet/SheetHeaderRow'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import Checkbox from '@common/components/Checkbox'
import FatToggle from '@common/components/FatToggle'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useBiometrics from '@common/hooks/useBiometrics'
import useBiometricsAvailability from '@common/hooks/useBiometricsAvailability'
import useController from '@common/hooks/useController'
import useExtraEntropy from '@common/hooks/useExtraEntropy'
import useTheme from '@common/hooks/useTheme'
import useOnboardingNavigation from '@common/modules/auth/hooks/useOnboardingNavigation'
import KeyStoreSetupForm from '@common/modules/keystore/components/KeyStoreSetupForm'
import TermsComponent from '@common/modules/terms/components'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import {
  MobileLayoutContainer,
  MobileLayoutWrapperMainContent
} from '@mobile/components/MobileLayoutWrapper/MobileLayoutWrapper'

const KeyStoreSetupScreen = () => {
  const { t } = useTranslation()

  const { goToPrevRoute } = useOnboardingNavigation()
  const { theme } = useTheme()
  const [agreedWithTerms, setAgreedWithTerms] = useState(true)
  const { ref: termsModalRef, open: openTermsModal, close: closeTermsModal } = useSheetRef()
  const animation = useRef(new Animated.Value(0)).current

  const { isLoading, saveBiometricsSecret } = useBiometrics()
  const { canEnableBiometrics } = useBiometricsAvailability()
  const { getExtraEntropy } = useExtraEntropy()
  const {
    state: { isReadyToStoreKeys, statuses },
    dispatch: keystoreDispatch
  } = useController('KeystoreController')
  const [biometricsEnabled, setBiometricsEnabled] = useState(false)

  // Holds the random biometrics secret between the onBeforeKeystoreSetup step
  // (biometric prompt + secure store save) and the keystore registration step
  // (which happens silently after the keystore is unlocked).
  const pendingBiometricsSecret = useRef<string | null>(null)

  useEffect(() => {
    if (!isLoading && canEnableBiometrics) setBiometricsEnabled(true)
  }, [isLoading, canEnableBiometrics])

  // Once the keystore is unlocked (after addSecret('password', ...) succeeds),
  // register the pending biometrics secret with the keystore.
  useEffect(() => {
    if (isReadyToStoreKeys && statuses.addSecret === 'SUCCESS' && pendingBiometricsSecret.current) {
      keystoreDispatch({
        type: 'method',
        params: {
          method: 'addSecret',
          args: ['biometrics', pendingBiometricsSecret.current, getExtraEntropy(), true]
        }
      })
      pendingBiometricsSecret.current = null
    }
  }, [isReadyToStoreKeys, statuses.addSecret, keystoreDispatch, getExtraEntropy])

  useEffect(() => {
    Animated.timing(animation, {
      toValue: 1,
      duration: 480,
      useNativeDriver: false
    }).start()
  }, [animation])

  return (
    <MobileLayoutContainer>
      <MobileLayoutWrapperMainContent
        withBackButton
        onBackButtonPress={goToPrevRoute}
        title={t('Set app password')}
        withScroll
        keyboardAwareScrollViewProps={{ bottomOffset: 220 }}
      >
        <Text weight="medium" appearance="secondaryText" style={spacings.mbXl}>
          {t('Used to access your local wallet and encrypt your data.')}
        </Text>

        <KeyStoreSetupForm
          agreedWithTerms={agreedWithTerms}
          onBeforeKeystoreSetup={async () => {
            Keyboard.dismiss()
            if (biometricsEnabled) {
              const secret = await saveBiometricsSecret()
              if (!secret) return false

              pendingBiometricsSecret.current = secret
            }
            return true
          }}
        >
          {canEnableBiometrics && (
            <View
              style={[
                flexbox.directionRow,
                flexbox.alignCenter,
                flexbox.justifySpaceBetween,
                spacings.mvSm
              ]}
            >
              <Text appearance="secondaryText">{t('Enable biometrics')}</Text>
              <FatToggle
                isOn={biometricsEnabled}
                onToggle={() => setBiometricsEnabled(!biometricsEnabled)}
                width={44}
                height={22}
                style={spacings.mr0}
              />
            </View>
          )}
          <View style={[spacings.ptSm, flexbox.flex1, flexbox.justifyEnd]}>
            <Checkbox
              testID="keystore-setup-checkbox"
              value={agreedWithTerms}
              onValueChange={setAgreedWithTerms}
              label={
                <View style={[flexbox.directionRow, flexbox.alignCenter]}>
                  <Text fontSize={12} appearance="secondaryText">
                    I agree to the{' '}
                  </Text>
                  <TouchableOpacity testID="terms-of-service-btn" onPress={() => openTermsModal()}>
                    <Text
                      fontSize={12}
                      weight="medium"
                      color={theme.linkText}
                      style={{ textDecorationLine: 'underline' }}
                    >
                      Terms of Service
                    </Text>
                  </TouchableOpacity>
                  <Text>.</Text>
                </View>
              }
            />
          </View>
        </KeyStoreSetupForm>
      </MobileLayoutWrapperMainContent>
      <BottomSheet id="terms-modal" closeBottomSheet={closeTermsModal} sheetRef={termsModalRef}>
        <SheetHeaderRow />
        <View style={[flexbox.alignCenter, flexbox.justifyCenter]}>
          <AmbireLogoWithBackgroundAndLogotype withText={false} style={spacings.mbLg} />
          <Text fontSize={32} weight="regular" style={[{ textAlign: 'center' }, spacings.mbXl]}>
            {t('Terms Of Service')}
          </Text>
        </View>
        {/* No Ok button, the sheet's X closes it */}
        <TermsComponent hasBottomSpacing={false} />
      </BottomSheet>
    </MobileLayoutContainer>
  )
}

export default KeyStoreSetupScreen
