import React from 'react'
import { StyleSheet, View } from 'react-native'

import HoldToProceedButton from '@common/components/HoldToProceedButton'
import NoKeysToSignAlert from '@common/components/NoKeysToSignAlert'
import Spinner from '@common/components/Spinner'
import useCompactLayout from '@common/hooks/useCompactLayout'
import useTheme from '@common/hooks/useTheme'
import ActionFooter from '@common/modules/action-requests/components/ActionFooter'
import ActionHeader from '@common/modules/action-requests/components/ActionHeader'
import SafetyChecksOverlay from '@common/modules/sign-account-op/components/SafetyChecksOverlay'
import Main from '@common/modules/sign-message/components/Contents/main'
import SignInWithEthereum from '@common/modules/sign-message/components/Contents/signInWithEthereum'
import KeySelect from '@common/modules/sign-message/components/KeySelect'
import SafeFooter from '@common/modules/sign-message/components/SafeFooter'
import SignWarningModal from '@common/modules/sign-message/components/SignWarningModal'
import useSignMessage from '@common/modules/sign-message/hooks/useSignMessage'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import SmallNotificationWindowWrapper from '@web/components/SmallNotificationWindowWrapper'
import { TabLayoutContainer } from '@web/components/TabLayoutWrapper/TabLayoutWrapper'

import getStyles from './styles'

const SignMessageScreen = () => {
  const { isWideFooterLayout } = useCompactLayout()
  const { styles } = useTheme(getStyles)
  const {
    t,
    signMessageState,
    signStatus,
    humanizedMessage,
    isHumanizing,
    hasReachedBottom,
    setHasReachedBottom,
    account,
    selectedAccountKeyStoreKeys,
    isViewOnly,
    hasOnlyUnsupportedKeys,
    userRequest,
    isLedgerConnected,
    isChooseSignerShown,
    setIsChooseSignerShown,
    shouldDisplayLedgerConnectModal,
    currentRequest,
    signingStep,
    moveToResponseScan,
    submitSignatureResponse,
    handleReject,
    handleQrSigningFlowOnBackPressed,
    handleQrSigningFlowOnRejectPressed,
    setSigner,
    chooseSigningKey,
    signWithDefaultSignerIfPossible,
    resolveButtonText,
    handleDismissLedgerConnectModal,
    shouldDisplayEIP1271Warning,
    view,
    threshold,
    isSafeNotDeployed,
    holdToProceedButtonText,
    holdToProceedCompleteText,
    hasSafetyBanners,
    holdToProceedButtonType,
    currentBannersKey,
    notReadyButtonText,
    shouldHoldToProceedWithSafe,
    acknowledgeBanners,
    isResolveActionDisabled,
    warningToConfirmBeforeSign,
    warningModalRef,
    confirmWarning,
    dismissWarning
  } = useSignMessage()

  // In the split second when the request window opens, but the state is not yet
  // initialized, to prevent a flash of the fallback visualization, show a
  // loading spinner instead (would better be a skeleton, but whatever).
  if (!signMessageState.isInitialized || !account || !userRequest) {
    return (
      <View style={[StyleSheet.absoluteFill, flexbox.center]}>
        <Spinner />
      </View>
    )
  }

  return (
    <SmallNotificationWindowWrapper>
      <SafetyChecksOverlay shouldBeVisible={signMessageState.safetyChecksLoading} />
      <TabLayoutContainer
        width="full"
        header={<ActionHeader />}
        renderDirectChildren={() => {
          if (account.safeCreation) {
            const safeFooter = (
              <>
                {hasOnlyUnsupportedKeys && (
                  <View
                    style={
                      isWideFooterLayout
                        ? [spacings.ph, spacings.mbSm]
                        : [spacings.phSm, spacings.ptSm]
                    }
                  >
                    <NoKeysToSignAlert
                      type="long"
                      isTransaction={false}
                      chainId={signMessageState.network?.chainId}
                    />
                  </View>
                )}
                <SafeFooter
                  key={userRequest.id}
                  account={account}
                  isSignLoading={signStatus === 'LOADING'}
                  onSign={setSigner}
                  chainId={userRequest.meta.chainId.toString()}
                  signed={signMessageState.signed || []}
                  importedKeys={selectedAccountKeyStoreKeys}
                  threshold={threshold}
                  // the first signer from the array is the current one
                  signingKeyAddr={signMessageState.signers?.[0]?.addr || ''}
                  isSignDisabled={isResolveActionDisabled}
                  notReadyButtonText={notReadyButtonText}
                  shouldHoldToProceed={shouldHoldToProceedWithSafe}
                  holdToProceedButtonType={holdToProceedButtonType}
                  holdToProceedKey={currentBannersKey}
                  onAcknowledgeBanners={acknowledgeBanners}
                  onReject={handleReject}
                />
              </>
            )

            if (isWideFooterLayout) return safeFooter

            // The same panel as the footer of any other account below
            return <View style={styles.compactFooterContainer}>{safeFooter}</View>
          }

          const actionFooter = (
            <ActionFooter
              onReject={handleReject}
              onResolve={signWithDefaultSignerIfPossible}
              resolveButtonText={resolveButtonText}
              resolveDisabled={isResolveActionDisabled}
              resolveButtonTestID="button-sign"
              rejectButtonText="Reject"
              withRejectOptions
              rejectOptionsTitle={t('Reject request')}
              rejectOptionText={t('Reject this request')}
              {...(hasSafetyBanners && !isViewOnly
                ? {
                    resolveNode: (
                      <View style={isWideFooterLayout ? flexbox.flex1 : undefined}>
                        <HoldToProceedButton
                          // Starts the hold over for another message or when the warnings change
                          key={currentBannersKey}
                          testID="button-sign"
                          style={
                            isWideFooterLayout
                              ? flexbox.alignSelfEnd
                              : { width: '100%', alignSelf: 'stretch' }
                          }
                          textStyle={{
                            whiteSpace: 'nowrap'
                          }}
                          size="large"
                          text={holdToProceedButtonText}
                          completeText={holdToProceedCompleteText}
                          buttonType={holdToProceedButtonType}
                          onHoldComplete={signWithDefaultSignerIfPossible}
                          disabled={isResolveActionDisabled}
                        />
                      </View>
                    )
                  }
                : {})}
              {...(isViewOnly && isWideFooterLayout && !hasOnlyUnsupportedKeys
                ? {
                    resolveNode: (
                      <View style={[{ flex: 3 }, flexbox.directionRow, flexbox.justifyEnd]}>
                        <NoKeysToSignAlert
                          type="short"
                          isTransaction={false}
                          chainId={signMessageState.network?.chainId}
                        />
                      </View>
                    )
                  }
                : {})}
            >
              {/* In full above the buttons, like on the sign transaction screen, to explain what to do */}
              {isViewOnly && (!isWideFooterLayout || hasOnlyUnsupportedKeys) ? (
                <View style={[spacings.mbSm, { width: '100%' }]}>
                  <NoKeysToSignAlert
                    type={hasOnlyUnsupportedKeys ? 'long' : 'short'}
                    isTransaction={false}
                    chainId={signMessageState.network?.chainId}
                  />
                </View>
              ) : null}
            </ActionFooter>
          )

          if (isWideFooterLayout) return actionFooter

          // Same as the mobile footer - a flat panel with an accent top border
          return <View style={styles.compactFooterContainer}>{actionFooter}</View>
        }}
      >
        <KeySelect
          isSigning={signStatus === 'LOADING'}
          handleChooseKey={chooseSigningKey}
          isChooseSignerShown={isChooseSignerShown}
          isChooseFeePayerKeyShown={false}
          handleClose={() => setIsChooseSignerShown(false)}
          selectedAccountKeyStoreKeys={selectedAccountKeyStoreKeys}
          account={account}
        />
        {!!warningToConfirmBeforeSign && (
          <SignWarningModal
            sheetRef={warningModalRef}
            warning={warningToConfirmBeforeSign}
            onConfirm={confirmWarning}
            onCancel={dismissWarning}
          />
        )}
        {view === 'reinitializing' && (
          <View style={[StyleSheet.absoluteFill, flexbox.center]}>
            <Spinner />
          </View>
        )}
        {view === 'sign-message' && (
          <Main
            shouldDisplayLedgerConnectModal={shouldDisplayLedgerConnectModal}
            isLedgerConnected={isLedgerConnected}
            handleDismissLedgerConnectModal={handleDismissLedgerConnectModal}
            hasReachedBottom={hasReachedBottom}
            setHasReachedBottom={setHasReachedBottom}
            shouldDisplayEIP1271Warning={shouldDisplayEIP1271Warning}
            isSafeNotDeployed={isSafeNotDeployed}
            currentRequest={currentRequest}
            signingStep={signingStep}
            handleOnContinue={moveToResponseScan}
            handleSubmitSignatureResponse={submitSignatureResponse}
            handleQrSigningFlowOnRejectPressed={handleQrSigningFlowOnRejectPressed}
            handleQrSigningFlowOnBackPressed={handleQrSigningFlowOnBackPressed}
            humanizedMessage={humanizedMessage}
            isHumanizing={isHumanizing}
          />
        )}
        {view === 'siwe' && (
          <SignInWithEthereum
            shouldDisplayLedgerConnectModal={shouldDisplayLedgerConnectModal}
            isLedgerConnected={isLedgerConnected}
            handleDismissLedgerConnectModal={handleDismissLedgerConnectModal}
            isSafeNotDeployed={isSafeNotDeployed}
            currentRequest={currentRequest}
            signingStep={signingStep}
            handleOnContinue={moveToResponseScan}
            handleSubmitSignatureResponse={submitSignatureResponse}
            handleQrSigningFlowOnRejectPressed={handleQrSigningFlowOnRejectPressed}
            handleQrSigningFlowOnBackPressed={handleQrSigningFlowOnBackPressed}
          />
        )}
      </TabLayoutContainer>
    </SmallNotificationWindowWrapper>
  )
}

export default React.memo(SignMessageScreen)
