import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Image, ImageSourcePropType, LayoutChangeEvent, View } from 'react-native'
import { Carousel } from 'react-native-reanimated-carousel'

import scanQrCodes from '@common/assets/images/scan-qr-codes.png'
import syncStepsOnTheExtension from '@common/assets/images/sync-steps-on-the-extension.gif'
import Alert from '@common/components/Alert'
import BottomSheet from '@common/components/BottomSheet'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import Button from '@common/components/Button'
import StepsGuide, { StepsGuideFooter, StepsGuideStep } from '@common/components/StepsGuide'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import { useScreenBackHandler } from '@common/contexts/screenBackContext'
import { useScreenFocusStore } from '@common/contexts/screenFocusContext'
import useBiometrics from '@common/hooks/useBiometrics'
import useBiometricsAvailability from '@common/hooks/useBiometricsAvailability'
import useController from '@common/hooks/useController'
import useNavigation from '@common/hooks/useNavigation'
import useTheme from '@common/hooks/useTheme'
import useToast from '@common/hooks/useToast'
import SyncPasswordOptions from '@common/modules/app-data-sync/components/SyncPasswordOptions'
import SyncScanFeedbackAlert from '@common/modules/app-data-sync/components/SyncScanFeedbackAlert'
import useAppDataSyncImport from '@common/modules/app-data-sync/hooks/useAppDataSyncImport'
import useSyncedPasswordSetup from '@common/modules/app-data-sync/hooks/useSyncedPasswordSetup'
import useOnboardingNavigation from '@common/modules/auth/hooks/useOnboardingNavigation'
import QrScannerWithPermission from '@common/modules/hardware-wallets/screens/QrScannerWithPermission'
import { ROUTES, WEB_ROUTES } from '@common/modules/router/constants/common'
import PasswordConfirmation from '@common/modules/settings/components/PasswordConfirmation'
import eventBus from '@common/services/event/eventBus'
import spacings from '@common/styles/spacings'
import common from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import text from '@common/styles/utils/text'
import { CORNER_RADIUS as SCAN_FRAME_CORNER_RADIUS } from '@mobile/components/CameraScanner/styles'
import {
  MobileLayoutContainer,
  MobileLayoutWrapperMainContent
} from '@mobile/components/MobileLayoutWrapper'
import { STACK_SETTLED_EVENT } from '@mobile/constants/navigationStack'

import type { AppDataSyncImportResult } from '@common/modules/app-data-sync/hooks/useAppDataSyncImport/useAppDataSyncImport'
import type { CarouselRef } from 'react-native-reanimated-carousel'
import type { AllControllersMappingType } from '@common/constants/controllersMapping'
import type { QrScanProgress } from '@common/modules/hardware-wallets/qr/utils/qrScanFeedback'

const SCANNER_SIZE = 280
// The asset is delivered at twice this size, so it stays sharp on dense screens
const SCAN_ILLUSTRATION_SIZE = 236
const ANIMATION_HEIGHT = 300
const ANIMATION_ASPECT_RATIO = 480 / 598
// A picture keeps its own corners: those of the phone screen it shows
const SCREENSHOT_RADIUS = 12

const selectHasPasswordSecret = (state: AllControllersMappingType['KeystoreController']) =>
  state.hasPasswordSecret
const selectAccountsCount = (state: AllControllersMappingType['AccountsController']) =>
  state.accounts.length

const ImportFromExtensionScreen = () => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { navigate, goBack, canGoBack } = useNavigation()
  const { addToast } = useToast()
  const { goToPrevRoute, goToNextRoute } = useOnboardingNavigation()
  const { state: hasPasswordSecret } = useController('KeystoreController', selectHasPasswordSecret)
  const { state: accountsCount } = useController('AccountsController', selectAccountsCount)
  const {
    ref: passwordSheetRef,
    open: openPasswordSheet,
    close: closePasswordSheet
  } = useSheetRef()
  const [isScanning, setIsScanning] = useState(false)
  const [scanProgress, setScanProgress] = useState<QrScanProgress | null>(null)
  // Remounts the scanner, which stops reading once a scan completes
  const [scannerKey, setScannerKey] = useState(0)
  // Set once the scanned accounts are prepared for the next steps of the flow
  const hasPreparedAccountsRef = useRef(false)
  const screenFocusStore = useScreenFocusStore()
  const [stepIndex, setStepIndex] = useState(0)
  // Onboarding only: the extension's password becomes this app's password as well, so
  // there is no second one to set. Off means the app asks for its own password next.
  const [isPasswordReused, setIsPasswordReused] = useState(true)
  const [isBiometricsToggled, setIsBiometricsToggled] = useState<boolean | null>(null)
  const { saveBiometricsSecret } = useBiometrics()
  const { canEnableBiometrics } = useBiometricsAvailability()
  // On by default once the device turns out to have biometrics, the same as on the
  // keystore setup screen, until the user says otherwise
  const isBiometricsEnabled = isBiometricsToggled ?? canEnableBiometrics
  const carouselRef = useRef<CarouselRef>(null)
  // The carousel needs an explicit width equal to its container's actual laid-out
  // width, so we measure it instead of guessing from the window
  const [carouselWidth, setCarouselWidth] = useState(0)

  const handleCarouselLayout = useCallback((e: LayoutChangeEvent) => {
    setCarouselWidth(e.nativeEvent.layout.width)
  }, [])

  const carouselStyle = useMemo(() => ({ width: carouselWidth }), [carouselWidth])

  const steps: StepsGuideStep[] = useMemo(
    () => [
      {
        id: 'steps-on-the-extension',
        illustration: (
          // The animation is a screenshot of the extension, so the design gives it the
          // rounded corners and the drop shadow of a window floating above the card
          <View
            style={{
              ...common.shadowPrimary,
              ...flexbox.alignSelfCenter,
              borderRadius: SCREENSHOT_RADIUS,
              backgroundColor: theme.primaryBackground
            }}
          >
            <Image
              source={syncStepsOnTheExtension as ImageSourcePropType}
              resizeMode="contain"
              style={{
                width: ANIMATION_HEIGHT * ANIMATION_ASPECT_RATIO,
                height: ANIMATION_HEIGHT,
                borderRadius: SCREENSHOT_RADIUS
              }}
            />
          </View>
        ),
        content: (
          <>
            <Text fontSize={14} weight="medium" appearance="secondaryText">
              {t('1. Find "Sync with mobile" in the Accounts section on the Ambire extension.')}
            </Text>
            <Text fontSize={14} weight="medium" appearance="secondaryText">
              {t('2. Click on "Export to mobile".')}
            </Text>
          </>
        )
      },
      {
        id: 'scan-qr-codes',
        illustration: (
          <Image
            source={scanQrCodes as ImageSourcePropType}
            resizeMode="contain"
            style={{ width: SCAN_ILLUSTRATION_SIZE, height: SCAN_ILLUSTRATION_SIZE }}
          />
        ),
        content: (
          <Text fontSize={14} weight="medium" appearance="secondaryText">
            {t(
              'Scan the QR codes with this device to sync the accounts. Hold your phone still until the process is complete.'
            )}
          </Text>
        )
      }
    ],
    [t, theme]
  )

  const handlePasswordSet = useCallback(() => {
    closePasswordSheet()
    goToNextRoute(WEB_ROUTES.accountPersonalize)
  }, [closePasswordSheet, goToNextRoute])

  const { setPasswordFromSync, isSettingPassword } = useSyncedPasswordSetup({
    onPasswordSet: handlePasswordSet
  })

  const leaveScreen = useCallback(() => {
    // Without accounts this is the onboarding flow, which came from the import method screen
    if (!accountsCount) return goToPrevRoute()

    // Going back instead of navigating, so the screen the user came from doesn't end up
    // with this one still ahead of it in the history
    if (canGoBack) return goBack()

    navigate(ROUTES.accountSelect)
  }, [accountsCount, canGoBack, goBack, goToPrevRoute, navigate])

  const handleImported = useCallback(
    async ({ password, importedAccountAddrs, syncedExtrasLabel }: AppDataSyncImportResult) => {
      // Only the settings, networks or Address Book came over, so there are no accounts to
      // set up or name. Onboarding goes back to the import method screen, as there is still no
      // account to go on with.
      if (!importedAccountAddrs.length) {
        closePasswordSheet()
        addToast(t('Synced: {{items}}.', { items: syncedExtrasLabel }), { type: 'success' })
        leaveScreen()
        return
      }

      hasPreparedAccountsRef.current = true

      // During onboarding the accounts arrive before this device has a password of its
      // own. Reusing the extension's one sets it (and biometrics) right here, so the
      // keystore setup screen is skipped and the sheet stays up until it lands.
      if (!hasPasswordSecret && isPasswordReused) {
        // A refused biometric prompt returns no secret. The accounts are already
        // prepared and the password still has to be set, so the flow goes on without
        // biometrics and only says so.
        const biometricsSecret = isBiometricsEnabled ? await saveBiometricsSecret() : null

        if (isBiometricsEnabled && !biometricsSecret)
          addToast(t('Biometrics were not enabled. You can turn them on in Settings.'), {
            type: 'info'
          })

        setPasswordFromSync({ password, biometricsSecret })
        return
      }

      closePasswordSheet()
      // Without a password of its own, setting one comes next, then naming the accounts
      goToNextRoute(WEB_ROUTES.accountPersonalize)
    },
    [
      addToast,
      closePasswordSheet,
      goToNextRoute,
      hasPasswordSecret,
      isBiometricsEnabled,
      isPasswordReused,
      leaveScreen,
      saveBiometricsSecret,
      setPasswordFromSync,
      t
    ]
  )

  const {
    handleScanComplete,
    hasScannedPayload,
    scannedAccounts,
    scanError,
    retryScan,
    importScannedData,
    isImporting
  } = useAppDataSyncImport({ onImported: handleImported })

  // Going back from the next steps drops the prepared accounts, and the scanned data is gone
  // already, so the scan starts over. Reset once the next screen has covered this one, so
  // neither the way there nor the way back shows it changing.
  useEffect(() => {
    const resetCoveredScan = () => {
      if (screenFocusStore.isFocused.current || !hasPreparedAccountsRef.current) return

      hasPreparedAccountsRef.current = false
      retryScan()
      setScanProgress(null)
      setScannerKey((key) => key + 1)
    }

    eventBus.addEventListener(STACK_SETTLED_EVENT, resetCoveredScan)
    return () => eventBus.removeEventListener(STACK_SETTLED_EVENT, resetCoveredScan)
  }, [screenFocusStore, retryScan])

  // The password of the other device confirms every sync, whatever was scanned, so it is
  // asked for as soon as the scan completes
  useEffect(() => {
    if (hasScannedPayload) openPasswordSheet()
  }, [hasScannedPayload, openPasswordSheet])

  const handleContinue = useCallback(() => openPasswordSheet(), [openPasswordSheet])

  // Closing the sheet keeps the scanned accounts, so that the user can pick the password
  // step back up from the alert instead of scanning all the codes again
  const handleClosePasswordSheet = useCallback(() => closePasswordSheet(), [closePasswordSheet])

  // The steps are swipeable, so the carousel owns the current step and `stepIndex`
  // follows it. Changing the step from the outside means scrolling the carousel.
  const handleStepIndexChange = useCallback((nextStepIndex: number) => {
    carouselRef.current?.scrollTo({ index: nextStepIndex, animated: true })
  }, [])

  const renderStep = useCallback(
    ({ index }: { index: number }) => <StepsGuide steps={steps} stepIndex={index} />,
    [steps]
  )

  const handleBackButtonPress = useCallback(() => {
    // The scanner is a step of this screen, so going back returns to the instructions. This
    // is where the scanned accounts are dropped, so that leaving and coming back starts a
    // fresh scan - dismissing the password prompt keeps them.
    if (isScanning) {
      retryScan()
      return setIsScanning(false)
    }

    // Same for the instructions themselves, which are a couple of steps
    if (stepIndex) return handleStepIndexChange(stepIndex - 1)

    leaveScreen()
  }, [handleStepIndexChange, isScanning, leaveScreen, retryScan, stepIndex])

  // The swipe and Android's back step back like the arrow while there is a step to go back
  // to, and leave the screen (as the arrow does then) from the first one
  useScreenBackHandler(isScanning || stepIndex ? handleBackButtonPress : null)

  const handleStartScanning = useCallback(() => {
    setScanProgress(null)
    setIsScanning(true)
  }, [])

  const togglePasswordReuse = useCallback(() => setIsPasswordReused((prev) => !prev), [])

  const toggleBiometrics = useCallback(
    () => setIsBiometricsToggled(!isBiometricsEnabled),
    [isBiometricsEnabled]
  )

  return (
    <MobileLayoutContainer
      footer={
        isScanning ? (
          <>
            <SyncScanFeedbackAlert
              // A rejected code puts its own message over the scanner, so the aiming hints
              // (and the progress of a scan that led nowhere) step aside
              progress={scanError ? null : scanProgress}
              hasScannedPayload={hasScannedPayload}
              scannedAccountsCount={scannedAccounts.length}
            />
            {/* The password prompt opens on its own, so this is how the user gets back to
            it after dismissing it, without having to scan everything again */}
            {!!hasScannedPayload && (
              <Button
                testID="continue-after-sync-scan"
                type="primary"
                text={t('Continue')}
                disabled={isImporting}
                onPress={handleContinue}
                hasBottomSpacing={false}
                style={spacings.mtMd}
              />
            )}
          </>
        ) : (
          <StepsGuideFooter
            steps={steps}
            stepIndex={stepIndex}
            onStepIndexChange={handleStepIndexChange}
            finishText={t('Scan QR code')}
            onFinish={handleStartScanning}
            nextButtonTestID="sync-import-next-step"
            finishButtonTestID="sync-import-start-scanning"
          />
        )
      }
    >
      <MobileLayoutWrapperMainContent
        withBackButton
        onBackButtonPress={handleBackButtonPress}
        title={t('Import from extension')}
      >
        {isScanning ? (
          <>
            <Text
              fontSize={14}
              weight="medium"
              appearance="secondaryText"
              style={[text.center, spacings.mbLg]}
            >
              {t('Scan the QR codes generated on your Ambire extension.')}
            </Text>
            {/* The same framing as the QR hardware wallet scanner */}
            <View
              style={{
                width: SCANNER_SIZE + 4,
                height: SCANNER_SIZE + 4,
                ...flexbox.alignSelfCenter,
                // Concentric with the corners of the 280 scan frame, 2 in
                borderRadius: SCAN_FRAME_CORNER_RADIUS + 2,
                overflow: 'hidden'
              }}
            >
              <QrScannerWithPermission
                key={scannerKey}
                onComplete={handleScanComplete}
                disabled={hasScannedPayload || isImporting}
                externalError={scanError}
                onExternalRetry={retryScan}
                onProgress={setScanProgress}
              />
            </View>
          </>
        ) : (
          <View style={flexbox.flex1} onLayout={handleCarouselLayout}>
            {carouselWidth > 0 && (
              <Carousel
                ref={carouselRef}
                style={carouselStyle}
                data={steps}
                loop={false}
                // Leaving the scanner remounts the carousel, which must come back on the
                // step the scanner was started from
                defaultIndex={stepIndex}
                onSnapToItem={setStepIndex}
                renderItem={renderStep}
              />
            )}
          </View>
        )}
      </MobileLayoutWrapperMainContent>

      <BottomSheet
        id="verify-extension-password"
        sheetRef={passwordSheetRef}
        closeBottomSheet={handleClosePasswordSheet}
      >
        <PasswordConfirmation
          title={t('Verify extension password')}
          text={t('Enter your extension password')}
          submitText={t('Confirm')}
          // The sheet opens after this mounts, so an automatic focus would land off
          // screen and leave the keyboard down - the field is tapped instead
          withAutoFocus={false}
          isSubmitting={isImporting || isSettingPassword}
          onCustomSubmit={importScannedData}
          // Only called when the local keystore gets unlocked, which this flow never does
          onPasswordConfirmed={() => {}}
        >
          <Alert
            type="info"
            size="sm"
            title={t('Make sure you are entering the password of your Ambire extension.')}
          />
          {/* The password is set up along with the synced accounts, so with none of them
          (only settings, networks or contacts) there is nothing to set up */}
          {!hasPasswordSecret && !!scannedAccounts.length && (
            <SyncPasswordOptions
              isPasswordReused={isPasswordReused}
              onTogglePasswordReuse={togglePasswordReuse}
              isBiometricsAvailable={canEnableBiometrics}
              isBiometricsEnabled={isBiometricsEnabled}
              onToggleBiometrics={toggleBiometrics}
            />
          )}
        </PasswordConfirmation>
      </BottomSheet>
    </MobileLayoutContainer>
  )
}

export default memo(ImportFromExtensionScreen)
