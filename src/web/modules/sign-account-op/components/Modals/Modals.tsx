import { FC, lazy, Suspense, useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import BottomSheet from '@common/components/BottomSheet'
import DualChoiceWarningModal from '@common/components/DualChoiceWarningModal'
import useController from '@common/hooks/useController'
import GasFeeUpdatedModal from '@common/modules/sign-account-op/components/GasFeeUpdatedModal/GasFeeUpdatedModal'
import SignAccountOpHardwareWalletSigningModal from '@common/modules/sign-account-op/components/SignAccountOpHardwareWalletSigningModal'
import { ModalsProps } from '@common/modules/sign-account-op/types/modals'
import spacings from '@common/styles/spacings'
import text from '@common/styles/utils/text'
import { getUiType } from '@common/utils/uiType'

// Lazy to not load HW libraries
const LedgerConnectModal = lazy(
  () => import('@common/modules/hardware-wallets/components/LedgerConnectModal')
)
const QrSigningFlowScreen = lazy(
  () => import('@common/modules/hardware-wallets/screens/QrSigningFlowScreen')
)

const { isTab, isRequestWindow } = getUiType()

const Modals: FC<ModalsProps> = ({
  renderedButNotNecessarilyVisibleModal,
  signAccountOpState,
  warningModalRef,
  gasFeeUpdatedModalRef,
  handleAcceptGasFeeUpdate,
  handleDismissGasFeeUpdate,
  slowPaymasterRequest,
  shouldDisplayLedgerConnectModal,
  handleDismissLedgerConnectModal,
  shouldDisplayQrSigningModal,
  handleQrSigningFlowOnContinuePressed,
  handleQrSigningFlowSubmitSignatureResponse,
  handleQrSigningFlowOnClosePressed,
  handleQrSigningFlowOnRejectPressed,
  handleQrSigningFlowOnBackPressed,
  currentRequest,
  signingStep,
  warningToPromptBeforeSign,
  acknowledgeWarning,
  dismissWarning,
  autoOpen,
  actionType
}) => {
  const { t } = useTranslation()
  const { dispatch: swapAndBridgeDispatch } = useController('SwapAndBridgeController')
  const { dispatch: transferDispatch } = useController('TransferController')
  const { dispatch: signAccountOpDispatch } = useController('SignAccountOpController')
  const transactionProgress = useMemo(() => {
    const totalTransactions = signAccountOpState?.accountOp?.calls?.length || 0
    const signedTransactionsCount = signAccountOpState?.signedTransactionsCount

    if (
      totalTransactions <= 1 ||
      typeof signedTransactionsCount !== 'number' ||
      signedTransactionsCount < 0
    )
      return null

    return {
      current: Math.min(signedTransactionsCount, totalTransactions),
      total: totalTransactions
    }
  }, [signAccountOpState?.accountOp?.calls?.length, signAccountOpState?.signedTransactionsCount])

  if (renderedButNotNecessarilyVisibleModal === 'warnings') {
    return (
      <BottomSheet
        id="warning-modal"
        closeBottomSheet={!slowPaymasterRequest ? dismissWarning : undefined}
        sheetRef={warningModalRef}
        type={isTab || isRequestWindow ? 'modal' : 'bottom-sheet'}
        withBackdropBlur={false}
        shouldBeClosableOnDrag={false}
        autoOpen={autoOpen === 'warnings'}
      >
        {warningToPromptBeforeSign && (
          <DualChoiceWarningModal
            title={t(warningToPromptBeforeSign.title)}
            description={t(warningToPromptBeforeSign.text || '')}
            primaryButtonText={t('Proceed')}
            // A closable warning has the sheet's X instead
            secondaryButtonText={slowPaymasterRequest ? t('Cancel') : undefined}
            onPrimaryButtonPress={acknowledgeWarning}
            onSecondaryButtonPress={dismissWarning}
            type={warningToPromptBeforeSign?.type}
          />
        )}
        {slowPaymasterRequest && (
          <DualChoiceWarningModal.Wrapper>
            <DualChoiceWarningModal.ContentWrapper>
              <DualChoiceWarningModal.TitleAndIcon
                title={t('Sending transaction is taking longer than expected')}
                style={spacings.mbTy}
              />
              <DualChoiceWarningModal.Text
                style={{ ...text.center, ...spacings.mbLg }}
                text={t('Please wait...')}
                weight="medium"
              />
              <DualChoiceWarningModal.Text
                style={{ ...text.center, fontSize: 14, ...spacings.mb }}
                text={t('(Reason: paymaster is taking longer than expected)')}
              />
            </DualChoiceWarningModal.ContentWrapper>
          </DualChoiceWarningModal.Wrapper>
        )}
      </BottomSheet>
    )
  }

  if (renderedButNotNecessarilyVisibleModal === 'gas-fee-updated' && signAccountOpState) {
    return (
      <BottomSheet
        id="gas-fee-updated-modal"
        closeBottomSheet={handleDismissGasFeeUpdate}
        sheetRef={gasFeeUpdatedModalRef}
        type={isTab || isRequestWindow ? 'modal' : 'bottom-sheet'}
        withBackdropBlur={false}
        shouldBeClosableOnDrag={false}
        autoOpen={autoOpen === 'gas-fee-updated'}
      >
        <GasFeeUpdatedModal
          signAccountOpState={signAccountOpState}
          onAccept={handleAcceptGasFeeUpdate}
          onCancel={handleDismissGasFeeUpdate}
        />
      </BottomSheet>
    )
  }

  if (renderedButNotNecessarilyVisibleModal === 'ledger-connect') {
    return (
      <Suspense fallback={null}>
        <LedgerConnectModal
          isVisible={shouldDisplayLedgerConnectModal}
          handleClose={handleDismissLedgerConnectModal}
          displayOptionToAuthorize={false}
        />
      </Suspense>
    )
  }

  if (renderedButNotNecessarilyVisibleModal === 'qr-sign' && currentRequest && signingStep) {
    return (
      <Suspense fallback={null}>
        <QrSigningFlowScreen
          handleClose={handleQrSigningFlowOnClosePressed}
          isVisible={shouldDisplayQrSigningModal}
          onContinue={handleQrSigningFlowOnContinuePressed}
          currentRequest={currentRequest}
          signingStep={signingStep}
          signingRequest={signAccountOpState?.hardwareWalletSigningRequest}
          humanization={signAccountOpState?.humanization}
          transactionProgress={transactionProgress}
          submitSignatureResponse={handleQrSigningFlowSubmitSignatureResponse}
          onReject={handleQrSigningFlowOnRejectPressed}
          handleQrSigningFlowOnBackPressed={handleQrSigningFlowOnBackPressed}
          isWaitingForPreviousTxn={signAccountOpState?.isWaitingForPreviousTxn}
        />
      </Suspense>
    )
  }

  if (renderedButNotNecessarilyVisibleModal === 'hw-sign' && signAccountOpState) {
    return (
      <SignAccountOpHardwareWalletSigningModal
        activeSigningKeyType={signAccountOpState.activeSigningKeyType}
        shouldSignAuth={signAccountOpState.shouldSignAuth}
        signedTransactionsCount={signAccountOpState.signedTransactionsCount}
        hardwareWalletSigningRequest={signAccountOpState.hardwareWalletSigningRequest}
        humanization={signAccountOpState.humanization}
        isPaymasterSlow={slowPaymasterRequest}
        isWaitingForPreviousTxn={signAccountOpState.isWaitingForPreviousTxn}
        accountOp={signAccountOpState.accountOp}
        // A Safe owner approval is signed in the Safe request's window, so it isn't moved to one
        actionType={actionType === 'safeOwnerApproval' ? undefined : actionType}
        cancelReq={() => {
          if (actionType === 'swapAndBridge') {
            return swapAndBridgeDispatch({
              type: 'method',
              params: {
                method: 'cancelSignReq',
                args: []
              }
            })
          }
          if (actionType === 'transfer') {
            return transferDispatch({
              type: 'method',
              params: {
                method: 'cancelSignReq',
                args: []
              }
            })
          }
          if (actionType === 'safeOwnerApproval') {
            return signAccountOpDispatch({
              type: 'method',
              params: {
                method: 'callSafeOwnerApprovalMethod',
                args: ['cancelSignReq', []]
              }
            })
          }

          signAccountOpDispatch({
            type: 'method',
            params: {
              method: 'cancelSignReq',
              args: []
            }
          })
        }}
      />
    )
  }

  return null
}

export default Modals
