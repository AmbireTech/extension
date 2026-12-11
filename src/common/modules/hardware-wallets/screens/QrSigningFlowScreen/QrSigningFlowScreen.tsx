import React, { useCallback, useEffect, useMemo } from 'react'
import { View } from 'react-native'

import { HardwareWalletSigningRequest } from '@ambire-common/interfaces/signAccountOp'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import type { IrCall } from '@ambire-common/libs/humanizer/interfaces'
import BottomSheet from '@common/components/BottomSheet'
import ModalHeader from '@common/components/BottomSheet/ModalHeader'
import Button from '@common/components/Button'
import FooterGlassView from '@common/components/FooterGlassView'
import Text from '@common/components/Text'
import { isWeb } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import useCompactLayout from '@common/hooks/useCompactLayout'
import useTheme from '@common/hooks/useTheme'
import { QrSigningStep, QrSignRequest } from '@common/modules/hardware-wallets/qr/types'
import QrSignRequestScreen from '@common/modules/hardware-wallets/screens/QrSignRequestScreen'
import QrSignResponseScanner from '@common/modules/hardware-wallets/screens/QrSignResponseScanner'
import MevProtectionWaitingNotice from '@common/modules/sign-account-op/components/MevProtectionWaitingNotice'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import { getUiType } from '@common/utils/uiType'

const { isTab } = getUiType()

type Props = {
  isVisible: boolean
  handleClose?: () => void
  currentRequest: QrSignRequest | null
  signingStep: QrSigningStep
  signingRequest?: HardwareWalletSigningRequest | null
  /** The calls as Ambire humanized them on the sign screen */
  humanization?: IrCall[]
  transactionProgress?: {
    current: number
    total: number
  } | null
  onContinue: () => void
  submitSignatureResponse: (payload: string | Uint8Array) => void
  onReject: () => void
  handleQrSigningFlowOnBackPressed: () => void
  /**
   * A batch sent with MEV protection waits for each transaction to be confirmed before the
   * next one can be signed, so there's no request to show in between
   */
  isWaitingForPreviousTxn?: boolean
}

const QrSigningFlowScreen = ({
  isVisible,
  handleClose = () => {},
  currentRequest,
  signingStep,
  signingRequest = null,
  humanization,
  transactionProgress = null,
  onContinue,
  submitSignatureResponse,
  onReject,
  handleQrSigningFlowOnBackPressed,
  isWaitingForPreviousTxn = false
}: Props) => {
  const { ref, open, close } = useSheetRef()
  const { isCompactLayout: withMobileLayout } = useCompactLayout()
  const { t } = useTranslation()
  const { theme } = useTheme()

  const request = useMemo(() => currentRequest, [currentRequest])
  const step = useMemo(() => signingStep, [signingStep])

  useEffect(() => {
    if (isVisible) open()
    else close()
  }, [open, close, isVisible])

  // Before a step starts there is nothing to act on, so a swipe closes it too. Mid-signing
  // only the X does, so a stray swipe can't cancel it
  const isClosableOnDrag = !request || step === 'idle'

  const title = step === 'scan-response' ? t('Scan QR response') : t('Sign with QR wallet')

  const handleOnRejectPressed = useCallback(() => {
    close()
    onReject()
  }, [close, onReject])

  // Sticky footer, so the action stays in place while a long signing request scrolls.
  // The header's X cancels the signing
  const footerComponent = useMemo(() => {
    if (!withMobileLayout || !request || step !== 'show-request') return undefined

    return (
      <View style={[spacings.ptSm, { backgroundColor: theme.primaryBackground }]}>
        <Button
          size="regular"
          hasBottomSpacing={false}
          text={t('Get signature')}
          onPress={onContinue}
        />
      </View>
    )
  }, [request, step, theme.primaryBackground, t, onContinue, withMobileLayout])

  return (
    <BottomSheet
      id="qr-signing-flow-screen"
      sheetRef={ref}
      adjustToContentHeight={withMobileLayout}
      modalHeight={isWeb && !withMobileLayout ? 585 : undefined}
      onClosed={handleClose}
      autoOpen={isVisible}
      type={!isTab ? 'bottom-sheet' : 'modal'}
      withBackdropBlur={false}
      shouldBeClosableOnDrag={isClosableOnDrag}
      closeBottomSheet={isClosableOnDrag ? close : handleOnRejectPressed}
      FooterComponent={footerComponent}
      containerInnerWrapperStyles={isWeb && !withMobileLayout ? flexbox.flex1 : undefined}
      scrollViewProps={
        isWeb && !withMobileLayout
          ? {
              contentContainerStyle: flexbox.flex1
            }
          : undefined
      }
    >
      {/* While scanning, ‹ goes back to the QR code to sign */}
      <ModalHeader
        title={title}
        forceBackButtonOnMobile={step === 'scan-response'}
        handleClose={step === 'scan-response' ? handleQrSigningFlowOnBackPressed : undefined}
      />

      {!request && isWaitingForPreviousTxn ? (
        <View style={spacings.pbLg}>
          <MevProtectionWaitingNotice
            next={(transactionProgress?.current ?? 0) + 1}
            total={transactionProgress?.total ?? 0}
          />
        </View>
      ) : null}
      {!request && !isWaitingForPreviousTxn ? (
        <View style={[flexbox.alignCenter, spacings.ptXl, spacings.pbLg]}>
          <Text weight="medium" fontSize={18} style={[flexbox.center, spacings.mbSm]}>
            {t('Unable to start QR signing')}
          </Text>
          <Text fontSize={12} appearance="secondaryText" style={[flexbox.center]}>
            {t('The QR signing request is missing or invalid.')}
          </Text>
          <Text fontSize={12} appearance="secondaryText" style={[flexbox.center, spacings.mbLg]}>
            {t('Please close this window and try again.')}
          </Text>
          <FooterGlassView size="sm" absolute={false} style={spacings.pt}>
            <Button
              text={t('Close')}
              onPress={() => close()}
              size="regular"
              hasBottomSpacing={false}
              type={withMobileLayout ? 'tertiary' : 'secondary'}
            />
          </FooterGlassView>
        </View>
      ) : null}
      {!!request && step === 'show-request' ? (
        <QrSignRequestScreen
          urType={request.urType}
          urCborHex={request.urCborHex}
          onContinue={onContinue}
          transactionProgress={transactionProgress}
          signingRequest={signingRequest}
          humanization={humanization}
          isTooLargeForDevice={!!request.isTooLargeForDevice}
        />
      ) : null}
      {!!request && step === 'scan-response' ? (
        <QrSignResponseScanner onSignatureScanned={(payload) => submitSignatureResponse(payload)} />
      ) : null}
    </BottomSheet>
  )
}

export default React.memo(QrSigningFlowScreen)
