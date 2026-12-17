import { memo, useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ScrollView, View } from 'react-native'

import { SigningStatus } from '@ambire-common/interfaces/signAccountOp'
import { isSafeRejectionCall } from '@ambire-common/libs/accountOp/accountOp'
import { isCancelAccountOp } from '@ambire-common/libs/accountOp/cancel'
import { BUTTON_HEIGHT } from '@common/components/Button'
import GlassView from '@common/components/GlassView'
import NetworkBadge from '@common/components/NetworkBadge'
import NoKeysToSignAlert from '@common/components/NoKeysToSignAlert'
import useCompactLayout from '@common/hooks/useCompactLayout'
import useController from '@common/hooks/useController'
import useSign from '@common/hooks/useSign'
import useTheme from '@common/hooks/useTheme'
import ActionHeader from '@common/modules/action-requests/components/ActionHeader'
import EarlierPendingTransaction from '@common/modules/sign-account-op/components/EarlierPendingTransaction'
import ErrorInformation from '@common/modules/sign-account-op/components/ErrorInformation'
import Estimation from '@common/modules/sign-account-op/components/Estimation'
import Footer from '@common/modules/sign-account-op/components/Footer'
import { COMPACT_FEE_TO_BUTTONS_SPACING } from '@common/modules/sign-account-op/components/Footer/CompactFooterButtons'
import PendingTransactions from '@common/modules/sign-account-op/components/PendingTransactions'
import SafeAccountTabs from '@common/modules/sign-account-op/components/SafeAccountTabs'
import SafeApiFailedAlert from '@common/modules/sign-account-op/components/SafeApiFailedAlert'
import SafeEip712Data from '@common/modules/sign-account-op/components/SafeEip712Data'
import SafeNonce from '@common/modules/sign-account-op/components/SafeNonce'
import SafeOwnerApprovalSheet, {
  useSafeOwnerApproval
} from '@common/modules/sign-account-op/components/SafeOwnerApproval'
import SafeOwners from '@common/modules/sign-account-op/components/SafeOwners'
import SafeSignatureAdded from '@common/modules/sign-account-op/components/SafeSignatureAdded'
import SafetyChecksOverlay from '@common/modules/sign-account-op/components/SafetyChecksOverlay'
import SectionHeading from '@common/modules/sign-account-op/components/SectionHeading'
import Simulation from '@common/modules/sign-account-op/components/Simulation'
import SpeedUpNotNeededFee from '@common/modules/sign-account-op/components/SpeedUpStatus/SpeedUpNotNeededFee'
import SpeedUpStatus from '@common/modules/sign-account-op/components/SpeedUpStatus/SpeedUpStatus'
import KeySelect from '@common/modules/sign-message/components/KeySelect'
import spacings, { SPACING } from '@common/styles/spacings'
import { getPillRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import SmallNotificationWindowWrapper from '@web/components/SmallNotificationWindowWrapper'
import {
  TabLayoutContainer,
  TabLayoutWrapperMainContent
} from '@web/components/TabLayoutWrapper/TabLayoutWrapper'
import useCloseActionWindow from '@web/hooks/useCloseActionWindow'
import Modals from '@web/modules/sign-account-op/components/Modals/Modals'
import Pq1SafeApprovalSyncAlert from '@web/modules/sign-account-op/components/Pq1SafeApprovalSyncAlert'

import getStyles from './styles'

import type { Key } from '@ambire-common/interfaces/keystore'
import type { CallsUserRequest } from '@ambire-common/interfaces/userRequest'
import type { SafeAccountTab } from '@common/modules/sign-account-op/components/SafeAccountTabs'
import type { ActiveTab as SafeEip712ActiveTab } from '@common/modules/sign-account-op/components/SafeEip712Data'
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent } from 'react-native'

// Concentric with the 50 buttons 16 in from its bottom corners (25 + 16), like the other footers
const FOOTER_RADIUS = getPillRadius(BUTTON_HEIGHT) + SPACING

const isCloseToBottom = ({ layoutMeasurement, contentOffset, contentSize }: NativeScrollEvent) => {
  const paddingToBottom = 40
  return layoutMeasurement.height + contentOffset.y >= contentSize.height - paddingToBottom
}

const SignAccountOpScreen = () => {
  const { isNarrowWebLayout } = useCompactLayout()
  const {
    state: { currentUserRequest, visibleUserRequests },
    dispatch: requestsDispatch
  } = useController('RequestsController')
  const { state: signAccountOpState, dispatch: signAccountOpDispatch } =
    useController('SignAccountOpController')
  const isSpeedUpTransaction = !!signAccountOpState?.accountOp.meta?.speedUp?.enabled
  // A cancel is a speed up that replaces the pending transaction with an empty one
  const isCancelTransaction =
    !!signAccountOpState && isCancelAccountOp(signAccountOpState.accountOp)
  // The transaction being sped up was processed first, so all that's left is closing the request
  const isSpeedUpNotNeeded = signAccountOpState?.status?.type === SigningStatus.SpeedUpNotNeeded
  const { t } = useTranslation()
  const { theme, styles } = useTheme(getStyles)
  const closeActionWindow = useCloseActionWindow()
  const [containerHeight, setContainerHeight] = useState(0)
  const [contentHeight, setContentHeight] = useState(0)
  const [hasReachedBottom, setHasReachedBottom] = useState<boolean | null>(null)

  const handleAddToCart = useCallback(() => {
    closeActionWindow()
  }, [closeActionWindow])

  const handleUpdateStatus = useCallback(
    (status: SigningStatus) => {
      signAccountOpDispatch({
        type: 'method',
        params: {
          method: 'updateStatus',
          args: [status]
        }
      })
    },
    [signAccountOpDispatch]
  )
  const updateController = useCallback(
    (params: { signingKeyAddr?: Key['addr']; signingKeyType?: Key['type'] }) => {
      signAccountOpDispatch({
        type: 'method',
        params: {
          method: 'update',
          args: [params]
        }
      })
    },
    [signAccountOpDispatch]
  )

  const {
    renderedButNotNecessarilyVisibleModal,
    isViewOnly,
    dismissWarning,
    acknowledgeWarning,
    isChooseSignerShown,
    setIsChooseSignerShown,
    onSignButtonClick,
    handleChangeSigningKey,
    handleChangeSigningKeyAndClose,
    warningToPromptBeforeSign,
    handleDismissLedgerConnectModal,
    slowPaymasterRequest,
    slowRequest,
    isSignLoading,
    hasEstimation,
    warningModalRef,
    gasFeeUpdatedModalRef,
    handleAcceptGasFeeUpdate,
    handleDismissGasFeeUpdate,
    handleChangeFeePayerKeyType,
    isChooseFeePayerKeyShown,
    setIsChooseFeePayerKeyShown,
    shouldDisplayLedgerConnectModal,
    network,
    isSignDisabled,
    bundlerNonceDiscrepancy,
    primaryButtonText,
    signButtonText,
    holdToSignButtonText,
    extremeGasFeeSignButtonType,
    shouldHoldToProceed,
    holdToProceedButtonType,
    shouldDisplayQrSigningModal,
    handleQrSigningFlowOnContinuePressed,
    handleQrSigningFlowSubmitSignatureResponse,
    handleQrSigningFlowOnClosePressed,
    handleQrSigningFlowOnRejectPressed,
    handleQrSigningFlowOnBackPressed,
    currentRequest,
    signingStep,
    disabledReason,
    showSafeSigners,
    safeSignatureAdded,
    handleSafeSignatureAddedExitEnd
  } = useSign({
    handleUpdateStatus,
    signAccountOpState,
    handleUpdate: updateController,
    hasReachedBottom,
    onSafeSignComplete: handleAddToCart
  })
  const { approvingOwnerAddr, approvalToReview, startApproval, closeApproval } =
    useSafeOwnerApproval(signAccountOpState)

  const accountOpRequest = useMemo(() => {
    if (currentUserRequest?.kind !== 'calls') return undefined
    return currentUserRequest as CallsUserRequest
  }, [currentUserRequest])

  const [safeAccountTabState, setSafeAccountTabState] = useState({
    requestId: accountOpRequest?.id,
    activeTab: 'overview' as SafeAccountTab
  })
  const activeSafeAccountTab =
    safeAccountTabState.requestId === accountOpRequest?.id
      ? safeAccountTabState.activeTab
      : 'overview'
  const shouldUseSafeAccountTabs =
    !!signAccountOpState?.account.safeCreation && !signAccountOpState.accountOp.meta?.isSafeDeploy
  const isOverviewTabActive = !shouldUseSafeAccountTabs || activeSafeAccountTab === 'overview'

  const handleSafeAccountTabChange = useCallback(
    (activeTab: SafeAccountTab) => {
      setSafeAccountTabState({ requestId: accountOpRequest?.id, activeTab })
    },
    [accountOpRequest?.id]
  )

  const shouldRejectOnchain = useMemo(() => {
    if (!signAccountOpState?.account.safeCreation) return false
    // re-sending an already sent transaction is simply dropped, the sent one stays as it is
    if (signAccountOpState.accountOp.meta?.isResend) return false
    // A speed up reuses the signatures of the pending transaction it replaces, and a cancel
    // replaces it with an empty transaction, so rejecting either only closes the request.
    // The pending transaction itself is left as it is
    if (isSpeedUpTransaction) return false
    const { signature, signed } = signAccountOpState.accountOp
    const signedCount = signed?.length || 0

    return !!signature && signature !== '0x' && signedCount > 0
  }, [signAccountOpState, isSpeedUpTransaction])

  const isCancelDisabled = useMemo(() => {
    if (!shouldRejectOnchain || !signAccountOpState) return false

    const { calls, accountAddr } = signAccountOpState.accountOp
    return isSafeRejectionCall(calls, accountAddr)
  }, [shouldRejectOnchain, signAccountOpState])

  // Removes the request without an onchain Safe rejection, even if Safe signatures were collected
  const handleCloseAccountOp = useCallback(() => {
    if (!accountOpRequest) return

    requestsDispatch({
      type: 'method',
      params: {
        method: 'rejectUserRequests',
        args: [
          'User rejected the transaction request.',
          [accountOpRequest.id],
          { shouldOpenNextRequest: visibleUserRequests.length > 1 }
        ]
      }
    })
  }, [requestsDispatch, accountOpRequest, visibleUserRequests.length])

  const handleRejectAccountOp = useCallback(() => {
    if (!accountOpRequest) return

    if (shouldRejectOnchain) {
      if (isCancelDisabled) return

      requestsDispatch({
        type: 'method',
        params: {
          method: 'build',
          args: [
            {
              type: 'onchainSafeRejection',
              params: { requestId: accountOpRequest.id }
            }
          ]
        }
      })
      return
    }

    handleCloseAccountOp()
  }, [
    requestsDispatch,
    accountOpRequest,
    shouldRejectOnchain,
    isCancelDisabled,
    handleCloseAccountOp
  ])

  useEffect(() => {
    if (!isOverviewTabActive || isSignDisabled || !containerHeight || !contentHeight) return
    const isScrollNotVisible = contentHeight <= containerHeight

    const updateHasReachedBottomTimeout = setTimeout(() => {
      if (!hasReachedBottom) setHasReachedBottom(isScrollNotVisible)
    }, 0)

    return () => clearTimeout(updateHasReachedBottomTimeout)
  }, [
    contentHeight,
    containerHeight,
    hasReachedBottom,
    hasEstimation,
    isSignDisabled,
    isOverviewTabActive
  ])

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (!isOverviewTabActive || hasReachedBottom) return
      if (isCloseToBottom(event.nativeEvent)) setHasReachedBottom(true)
    },
    [hasReachedBottom, isOverviewTabActive]
  )

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    setContainerHeight(event.nativeEvent.layout.height)
  }, [])

  const handleContentSizeChange = useCallback(
    (_: number, height: number) => {
      if (isOverviewTabActive) setContentHeight(height)
    },
    [isOverviewTabActive]
  )

  const isAddToCartDisabled = useMemo(() => {
    if (signAccountOpState?.account.safeCreation) return false
    const readyToSign = signAccountOpState?.readyToSign

    return isSignLoading || (!readyToSign && !isViewOnly)
  }, [
    isSignLoading,
    isViewOnly,
    signAccountOpState?.readyToSign,
    signAccountOpState?.account.safeCreation
  ])

  if (safeSignatureAdded) {
    return (
      <SmallNotificationWindowWrapper>
        <SafeSignatureAdded
          signedCount={safeSignatureAdded.signedCount}
          threshold={safeSignatureAdded.threshold}
          closesAt={safeSignatureAdded.closesAt}
          onExitEnd={handleSafeSignatureAddedExitEnd}
        />
      </SmallNotificationWindowWrapper>
    )
  }

  const estimationFailed = signAccountOpState?.status?.type === SigningStatus.EstimationError

  const footerContent = (
    <>
      {!estimationFailed &&
      signAccountOpState?.canBroadcast &&
      signAccountOpState?.status?.type !== SigningStatus.Queued ? (
        // Like on mobile, the compact layout keeps a wider gap between the fee and the buttons
        <View
          style={isNarrowWebLayout ? { marginBottom: COMPACT_FEE_TO_BUTTONS_SPACING } : spacings.mb}
        >
          <SpeedUpNotNeededFee
            isSpeedUpNotNeeded={isSpeedUpNotNeeded}
            isCancel={isCancelTransaction}
          >
            <Estimation
              signAccountOpState={signAccountOpState}
              disabled={isSignLoading || isSpeedUpNotNeeded}
              hasEstimation={!!hasEstimation}
              slowRequest={slowRequest}
              isViewOnly={isViewOnly}
              isSponsored={signAccountOpState ? signAccountOpState.isSponsored : false}
              sponsor={signAccountOpState ? signAccountOpState.sponsor : undefined}
              updateType="Requests"
              bundlerNonceDiscrepancy={bundlerNonceDiscrepancy}
            />
          </SpeedUpNotNeededFee>
        </View>
      ) : null}

      {!isViewOnly &&
        signAccountOpState &&
        signAccountOpState?.errors.length === 0 &&
        !signAccountOpState.canBroadcast &&
        !!signAccountOpState.account.safeCreation &&
        showSafeSigners && (
          <SafeOwners
            account={signAccountOpState.account}
            onSign={handleChangeSigningKey}
            onSignAndClose={handleChangeSigningKeyAndClose}
            isSignLoading={isSignLoading}
            signingKeyAddr={signAccountOpState.accountOp.signingKeyAddr}
            chainId={signAccountOpState.accountOp.chainId.toString()}
            signed={signAccountOpState.accountOp.signed || []}
            importedKeys={signAccountOpState.accountKeyStoreKeys}
            smartAccountOwners={signAccountOpState.safeSmartAccountOwners}
            pendingApprovalOwners={signAccountOpState.safeOwnerApprovals.pendingOwners}
            approvingOwnerAddr={approvingOwnerAddr}
            onApprove={startApproval}
            threshold={signAccountOpState.threshold}
            style={isNarrowWebLayout ? spacings.mbXl : spacings.mb}
          />
        )}

      <Footer
        key={accountOpRequest?.id}
        onReject={handleRejectAccountOp}
        onAddToCart={handleAddToCart}
        isAddToCartDisplayed={
          !!signAccountOpState &&
          !!network &&
          signAccountOpState.accountOp.meta?.setDelegation === undefined &&
          // A speed up replaces the pending transaction as it is, so nothing can be added to it
          !isSpeedUpTransaction
        }
        isSignLoading={isSignLoading}
        isSignDisabled={isSignDisabled || !hasReachedBottom}
        buttonTooltipText={disabledReason}
        // Allow view only accounts or if no funds for gas to add to cart even if the txn is not ready to sign
        // because they can't sign it anyway
        isAddToCartDisabled={isAddToCartDisabled}
        onSign={onSignButtonClick}
        inProgressButtonText={primaryButtonText}
        buttonText={signButtonText}
        shouldHoldToProceed={shouldHoldToProceed}
        holdToProceedButtonText={holdToSignButtonText}
        shouldRejectOnchain={shouldRejectOnchain}
        isRejectDisabled={isCancelDisabled}
        holdToProceedButtonType={holdToProceedButtonType}
        signButtonType={extremeGasFeeSignButtonType}
        onClose={isSpeedUpNotNeeded ? handleCloseAccountOp : undefined}
      />
    </>
  )

  return (
    <SmallNotificationWindowWrapper>
      <SafetyChecksOverlay
        shouldBeVisible={
          !signAccountOpState?.isInitialized || !!signAccountOpState.safetyChecksLoading
        }
      />
      <Modals
        renderedButNotNecessarilyVisibleModal={renderedButNotNecessarilyVisibleModal}
        signAccountOpState={signAccountOpState}
        warningModalRef={warningModalRef}
        gasFeeUpdatedModalRef={gasFeeUpdatedModalRef}
        handleAcceptGasFeeUpdate={handleAcceptGasFeeUpdate}
        handleDismissGasFeeUpdate={handleDismissGasFeeUpdate}
        slowPaymasterRequest={slowPaymasterRequest}
        shouldDisplayLedgerConnectModal={shouldDisplayLedgerConnectModal}
        handleDismissLedgerConnectModal={handleDismissLedgerConnectModal}
        warningToPromptBeforeSign={warningToPromptBeforeSign}
        acknowledgeWarning={acknowledgeWarning}
        dismissWarning={dismissWarning}
        currentRequest={currentRequest}
        signingStep={signingStep}
        shouldDisplayQrSigningModal={shouldDisplayQrSigningModal}
        handleQrSigningFlowOnContinuePressed={handleQrSigningFlowOnContinuePressed}
        handleQrSigningFlowSubmitSignatureResponse={handleQrSigningFlowSubmitSignatureResponse}
        handleQrSigningFlowOnClosePressed={handleQrSigningFlowOnClosePressed}
        handleQrSigningFlowOnRejectPressed={handleQrSigningFlowOnRejectPressed}
        handleQrSigningFlowOnBackPressed={handleQrSigningFlowOnBackPressed}
        autoOpen={
          renderedButNotNecessarilyVisibleModal === 'gas-fee-updated'
            ? 'gas-fee-updated'
            : undefined
        }
      />
      {!!approvalToReview && (
        <SafeOwnerApprovalSheet
          approval={approvalToReview}
          onClose={closeApproval}
          Modals={Modals}
        />
      )}
      <TabLayoutContainer
        width="full"
        backgroundColor={theme.primaryBackground}
        header={<ActionHeader />}
        renderDirectChildren={() =>
          isNarrowWebLayout ? (
            // Same as the mobile footer - a flat panel with an accent top border
            <View style={styles.compactFooterContainer}>{footerContent}</View>
          ) : (
            <View style={[spacings.mhSm, spacings.mv]}>
              <GlassView borderRadius={FOOTER_RADIUS}>
                <View style={[spacings.ph, spacings.ptSm, spacings.pb, flexbox.flex1]}>
                  {footerContent}
                </View>
              </GlassView>
            </View>
          )
        }
      >
        {signAccountOpState && (
          <KeySelect
            isSigning={isSignLoading || !signAccountOpState.readyToSign}
            isChooseSignerShown={isChooseSignerShown}
            isChooseFeePayerKeyShown={isChooseFeePayerKeyShown}
            handleChooseKey={
              isChooseFeePayerKeyShown ? handleChangeFeePayerKeyType : handleChangeSigningKey
            }
            account={signAccountOpState.account}
            selectedAccountKeyStoreKeys={
              isChooseFeePayerKeyShown
                ? signAccountOpState.feePayerKeyStoreKeys
                : signAccountOpState.accountKeyStoreKeys
            }
            handleClose={() => {
              setIsChooseSignerShown(false)
              setIsChooseFeePayerKeyShown(false)
            }}
          />
        )}
        <TabLayoutWrapperMainContent
          withScroll={false}
          // In a narrow view the header already spaces the content like on mobile
          contentContainerStyle={isNarrowWebLayout ? [spacings.mt0, spacings.pb0] : spacings.mtSm}
        >
          {shouldUseSafeAccountTabs ? (
            <>
              {isNarrowWebLayout && <SafeNonce withNetwork />}
              {/* A Safe has tabs instead of the title the speed up status is shown under */}
              {isSpeedUpTransaction && (
                <View style={spacings.mbSm}>
                  <SpeedUpStatus
                    sentAt={signAccountOpState?.accountOp.meta?.speedUp?.replacedSentAt}
                    isCompleted={isSpeedUpNotNeeded}
                    isCancel={isCancelTransaction}
                  />
                </View>
              )}
              <SafeAccountTabs
                activeTab={activeSafeAccountTab}
                networkChainId={network?.chainId}
                onTabChange={handleSafeAccountTabChange}
                variant={isNarrowWebLayout ? 'segmented' : 'underlined'}
              />
            </>
          ) : (
            <View
              style={[
                flexbox.directionRow,
                flexbox.alignStart,
                flexbox.justifySpaceBetween,
                isNarrowWebLayout ? spacings.mbSm : spacings.mb
              ]}
            >
              <View>
                <SectionHeading withMb={false}>
                  {isCancelTransaction
                    ? t('Cancel transaction')
                    : isSpeedUpTransaction
                      ? t('Speed up')
                      : t('Overview')}
                </SectionHeading>
                {isSpeedUpTransaction && (
                  <SpeedUpStatus
                    sentAt={signAccountOpState?.accountOp.meta?.speedUp?.replacedSentAt}
                    isCompleted={isSpeedUpNotNeeded}
                    isCancel={isCancelTransaction}
                  />
                )}
              </View>
              <View style={[flexbox.directionRow, flexbox.alignCenter]}>
                <SafeNonce />
                <NetworkBadge
                  chainId={network?.chainId}
                  withOnPrefix
                  style={signAccountOpState?.account.safeCreation ? spacings.mlSm : undefined}
                />
              </View>
            </View>
          )}
          {/* TabLayoutWrapperMainContent supports scroll but the logic that determines the height
          of the content doesn't work with it, so we use a ScrollView here */}
          <ScrollView
            testID="sign-account-op-scroll-view"
            onScroll={handleScroll}
            onLayout={handleLayout}
            onContentSizeChange={handleContentSizeChange}
            scrollEventThrottle={16}
            // A ScrollView needs a bounded height on itself to know where its own scroll
            // boundary is (https://reactnative.dev/docs/scrollview) - without it, content
            // that doesn't fit can get clipped by an ancestor instead of being scrollable
            style={[flexbox.flex1, contentHeight > containerHeight ? spacings.prMi : {}]}
            contentContainerStyle={isNarrowWebLayout ? spacings.pbSm : undefined}
          >
            {isOverviewTabActive ? (
              <>
                <PendingTransactions
                  network={network}
                  setDelegation={signAccountOpState?.accountOp.meta?.setDelegation}
                  delegatedContract={signAccountOpState?.delegatedContract}
                  hideDeleteIcon={!!signAccountOpState?.accountOp.signed?.length}
                  size="md"
                />

                {/* Display errors only if the user is not in view-only mode */}
                {signAccountOpState?.errors?.length && !isViewOnly ? (
                  <ErrorInformation />
                ) : (
                  <>
                    {/* What the speed up would change no longer matters once it can't go through */}
                    {!isSpeedUpNotNeeded && (
                      <Simulation
                        network={network}
                        isViewOnly={isViewOnly}
                        isEstimationComplete={!!signAccountOpState?.isInitialized && !!network}
                      />
                    )}
                    {!shouldUseSafeAccountTabs && (
                      <SafeEip712Data
                        accountAddr={signAccountOpState?.accountOp.accountAddr}
                        chainId={signAccountOpState?.accountOp.chainId}
                        safeEip712Data={signAccountOpState?.safeEip712Data}
                      />
                    )}
                  </>
                )}
                {signAccountOpState?.hasSafeApiFailed && <SafeApiFailedAlert style={spacings.mt} />}
                {!!signAccountOpState && (
                  <Pq1SafeApprovalSyncAlert
                    accountAddr={signAccountOpState.account.addr}
                    calls={signAccountOpState.accountOp.calls}
                    style={spacings.mt}
                  />
                )}
                {isViewOnly && (
                  <NoKeysToSignAlert
                    style={spacings.mt}
                    chainId={signAccountOpState?.accountOp?.chainId}
                  />
                )}
                <EarlierPendingTransaction style={spacings.mt} />
              </>
            ) : (
              // The Hashes/Parsed/Raw sub-tabs are flattened into SafeAccountTabs above, so the
              // active one drives this instance instead of it rendering its own tab bar.
              <SafeEip712Data
                accountAddr={signAccountOpState?.accountOp.accountAddr}
                chainId={signAccountOpState?.accountOp.chainId}
                safeEip712Data={signAccountOpState?.safeEip712Data}
                withTitle={false}
                hideTabs
                activeTab={activeSafeAccountTab as SafeEip712ActiveTab}
                onTabChange={handleSafeAccountTabChange}
              />
            )}
          </ScrollView>
        </TabLayoutWrapperMainContent>
      </TabLayoutContainer>
    </SmallNotificationWindowWrapper>
  )
}

export default memo(SignAccountOpScreen)
