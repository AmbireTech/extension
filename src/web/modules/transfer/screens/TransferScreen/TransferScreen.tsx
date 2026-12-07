import { parseUnits } from 'ethers'
import React, { Suspense, useCallback, useMemo, useRef, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Pressable, View } from 'react-native'

import { FEE_COLLECTOR } from '@ambire-common/consts/addresses'
import { getPrivacyPoolsChainConfig } from '@ambire-common/consts/privacyPools'
import { AddressStateOptional } from '@ambire-common/interfaces/domains'
import { CallsUserRequest, RequestExecutionType } from '@ambire-common/interfaces/userRequest'
import { AccountOpStatus } from '@ambire-common/libs/accountOp/types'
import { findAccountOpOrReplacement } from '@ambire-common/libs/activity/replacements'
import { getSanitizedAmount } from '@ambire-common/libs/transfer/amount'
import { getBenzinUrlParams } from '@ambire-common/utils/benzin'
import { getAddressFromAddressState, getResolvedDomainName } from '@ambire-common/utils/domains'
import { getCallsCount } from '@ambire-common/utils/userRequest'
import Alert from '@common/components/Alert'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import { PanelBackButton, PanelTitle } from '@common/components/Panel/Panel'
import ScrollableWrapper from '@common/components/ScrollableWrapper'
import SkeletonLoader from '@common/components/SkeletonLoader'
import Spinner from '@common/components/Spinner'
import Text from '@common/components/Text'
import TrackProgress from '@common/components/TrackProgress'
import Completed from '@common/components/TrackProgress/ByStatus/Completed'
import Failed from '@common/components/TrackProgress/ByStatus/Failed'
import InProgress from '@common/components/TrackProgress/ByStatus/InProgress'
import useAddressInput from '@common/hooks/useAddressInput'
import useController from '@common/hooks/useController'
import useControllerSession from '@common/hooks/useControllerSession'
import useHasGasTank from '@common/hooks/useHasGasTank'
import useNavigation from '@common/hooks/useNavigation'
import usePrivacyPoolsAccounts from '@common/hooks/usePrivacyPoolsAccounts'
import useShouldRenderRequestInPanel from '@common/hooks/useShouldRenderRequestInPanel'
import useSyncedState from '@common/hooks/useSyncedState'
import useToast from '@common/hooks/useToast'
import { ROUTES, WEB_ROUTES } from '@common/modules/router/constants/common'
import { getRouteForUserRequest } from '@common/modules/router/helpers'
import BatchAdded from '@common/modules/sign-account-op/components/OneClick/BatchModal/BatchAdded'
import Buttons from '@common/modules/sign-account-op/components/OneClick/Buttons'
import Estimation from '@common/modules/sign-account-op/components/OneClick/Estimation'
import useTrackAccountOp from '@common/modules/sign-account-op/hooks/OneClick/useTrackAccountOp'
import GasTankInfoModal from '@common/modules/transfer/components/GasTankInfoModal'
import PrivacyPoolsDepositAcknowledgement from '@common/modules/transfer/components/PrivacyPoolsDepositAcknowledgement'
import SendForm from '@common/modules/transfer/components/SendForm/SendForm'
import usePrivacyPoolsDepositFee from '@common/modules/transfer/hooks/usePrivacyPoolsDepositFee'
import getTransferBuildRequest from '@common/modules/transfer/utils/getTransferBuildRequest'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import { openInTab } from '@common/utils/links'
import { getVisibleNftTokenId } from '@common/utils/nft'
import { getUiType } from '@common/utils/uiType'
import { Content, Wrapper } from '@web/components/TransactionsScreen'
import PrivacyPoolsCompleted from '@web/modules/privacy-pools/components/PrivacyPoolsCompleted'
import Modals from '@web/modules/sign-account-op/components/Modals'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const { isRequestWindow, isPopup } = getUiType()

const selectVisibleUserRequests = (state: AllControllersMappingType['RequestsController']) =>
  state.visibleUserRequests
const selectUserRequests = (state: AllControllersMappingType['RequestsController']) =>
  state.userRequests
const selectAccountsOps = (state: AllControllersMappingType['ActivityController']) =>
  state.accountsOps

const TransferScreen = ({ isTopUpScreen }: { isTopUpScreen?: boolean }) => {
  const { addToast } = useToast()
  const { state: transferState, dispatch: transferDispatch } = useController('TransferController')
  const privacyPoolsDepositFee = usePrivacyPoolsDepositFee()
  const { dispatch: requestsDispatch } = useController('RequestsController')
  const { verifiedDomainsStatus, domains } = useController('DomainsController').state
  const {
    isTopUp,
    validationFormMsgs,
    addressState,
    isRecipientHumanizerKnownTokenOrSmartContract,
    isRecipientAddressUnknown,
    isFormValid,
    signAccountOpController,
    latestBroadcastedAccountOp,
    latestBroadcastedToken,
    latestBroadcastedNft,
    hasProceeded,
    selectedNft,
    selectedChainId,
    amountFieldMode,
    amount: controllerAmount,
    amountInFiat,
    privacyPoolsRecipient,
    isPreparingPrivacyPoolsDeposit,
    privacyPoolsDepositError,
    privacyPoolsDepositPrivacy
  } = transferState
  const { accounts: privacyPoolsAccounts } = usePrivacyPoolsAccounts()

  const amountInFiatBigInt = useMemo(() => {
    try {
      return parseUnits(getSanitizedAmount(amountInFiat, 6), 6)
    } catch (e) {
      return 0n
    }
  }, [amountInFiat])

  const { navigate } = useNavigation()
  const shouldRenderRequestInPanel = useShouldRenderRequestInPanel()
  const { t } = useTranslation()
  const { state: visibleUserRequests } = useController(
    'RequestsController',
    selectVisibleUserRequests
  )
  const {
    state: { account, portfolio }
  } = useController('SelectedAccountController')
  const { state: userRequests } = useController('RequestsController', selectUserRequests)

  const {
    ref: gasTankSheetRef,
    open: openGasTankInfoBottomSheet,
    close: closeGasTankInfoBottomSheet
  } = useSheetRef()
  const { state: accountsOps } = useController('ActivityController', selectAccountsOps)
  const { canUseGasTank } = useHasGasTank({ account })
  const recipientMenuClosedAutomatically = useRef(false)

  const [showAddedToBatch, setShowAddedToBatch] = useState(false)
  const [latestBatchedNetwork, setLatestBatchedNetwork] = useState<bigint | undefined>()
  const [isPrivacyPoolsDepositAcknowledged, setIsPrivacyPoolsDepositAcknowledged] = useState(false)
  const [acknowledgementRecipient, setAcknowledgementRecipient] = useState(privacyPoolsRecipient)

  // Acknowledged again for every recipient picked, even one acknowledged before
  if (acknowledgementRecipient !== privacyPoolsRecipient) {
    setAcknowledgementRecipient(privacyPoolsRecipient)
    setIsPrivacyPoolsDepositAcknowledged(false)
  }

  const controllerAmountFieldValue = amountFieldMode === 'token' ? controllerAmount : amountInFiat
  const [amountFieldValue, setAmountFieldValue] = useSyncedState<string>({
    backgroundState: controllerAmountFieldValue,
    updateBackgroundState: (newAmount) => {
      transferDispatch({
        type: 'method',
        params: { method: 'update', args: [{ amount: newAmount, isAmountUpdateFromField: true }] }
      })
    },
    forceUpdateOnChangeList: [
      transferState.programmaticUpdateCounter,
      transferState.amountFieldMode
    ]
  })
  const [addressStateFieldValue, setAddressStateFieldValue] = useSyncedState<string>({
    backgroundState: addressState.fieldValue,
    updateBackgroundState: (newAddress: string) => {
      transferDispatch({
        type: 'method',
        params: { method: 'update', args: [{ addressState: { fieldValue: newAddress } }] }
      })
    },
    forceUpdateOnChangeList: [transferState.programmaticUpdateCounter]
  })

  const isLocalStateOutOfSync =
    controllerAmountFieldValue !== amountFieldValue ||
    addressState.fieldValue !== addressStateFieldValue

  const submittedAccountOp = useMemo(() => {
    if (!accountsOps.transfer || !latestBroadcastedAccountOp) return

    // Once sped up, the activity shows its speed up instead of it
    return findAccountOpOrReplacement(accountsOps.transfer.result.items, latestBroadcastedAccountOp)
  }, [accountsOps.transfer, latestBroadcastedAccountOp])

  const accountUserRequests = useMemo(() => {
    if (!account || !userRequests.length) return []

    return userRequests.filter(
      (r) =>
        r.kind === 'calls' &&
        r.meta.accountAddr === account.addr &&
        !r.signAccountOp.isSignAndBroadcastInProgress &&
        !r.signAccountOp.accountOp.signature
    )
  }, [userRequests, account])

  const networkUserRequests = useMemo(() => {
    if (!selectedChainId || !account || !userRequests.length) return []

    return accountUserRequests.filter((r) => r.meta.chainId === selectedChainId)
  }, [selectedChainId, account, userRequests.length, accountUserRequests])

  const batchNetworkUserRequestsCount = useMemo(() => {
    if (!latestBatchedNetwork || !account || !accountUserRequests.length) return 0

    const reqs = accountUserRequests.filter((r) => r.meta.chainId === latestBatchedNetwork)

    return getCallsCount(reqs)
  }, [latestBatchedNetwork, account, accountUserRequests])

  const navigateOut = useCallback(() => {
    if (isRequestWindow) {
      if (!account) return

      requestsDispatch({
        type: 'method',
        params: {
          method: 'removeUserRequests',
          args: [[`${account.addr}-transfer-sign`]]
        }
      })
    } else {
      navigate(WEB_ROUTES.dashboard)
    }
  }, [requestsDispatch, navigate, account])

  const { sessionHandler } = useTrackAccountOp({
    address: latestBroadcastedAccountOp?.accountAddr,
    chainId: latestBroadcastedAccountOp?.chainId,
    sessionId: 'transfer'
  })

  const explorerLink = useMemo(() => {
    if (!submittedAccountOp) return

    const { chainId, identifiedBy, txnId } = submittedAccountOp

    if (!chainId || !identifiedBy || !txnId) return

    return `https://explorer.ambire.com/${getBenzinUrlParams({ chainId, txnId, identifiedBy })}`
  }, [submittedAccountOp])

  useControllerSession({
    // Optimization: Don't apply filtration if we don't have a recent broadcasted account op
    isEnabled: !!latestBroadcastedAccountOp?.accountAddr && !!latestBroadcastedAccountOp?.chainId,
    open: sessionHandler.initSession,
    close: sessionHandler.killSession
  })

  const displayedView: 'transfer' | 'batch' | 'track' | 'loading' = useMemo(() => {
    // If the screen type doesn't match the controller state, we show a loading state
    // This avoids showing the wrong screen for a brief moment0
    if (!!isTopUpScreen !== !!isTopUp) return 'loading'

    if (showAddedToBatch) return 'batch'

    if (latestBroadcastedAccountOp) return 'track'

    return 'transfer'
  }, [isTopUp, isTopUpScreen, latestBroadcastedAccountOp, showAddedToBatch])

  const {
    ref: estimationModalRef,
    open: openEstimationModal,
    close: closeEstimationModal
  } = useSheetRef()

  const closeEstimationModalAndDispatch = useCallback(() => {
    transferDispatch({
      type: 'method',
      params: {
        method: 'setUserProceeded',
        args: [false]
      }
    })
    closeEstimationModal()
  }, [closeEstimationModal, transferDispatch])

  const openEstimationModalAndDispatch = useCallback(() => {
    transferDispatch({
      type: 'method',
      params: {
        method: 'setUserProceeded',
        args: [true]
      }
    })
    openEstimationModal()
  }, [openEstimationModal, transferDispatch])

  // Used to resolve ENS and keep the controller in sync with the resolved field value
  const setAddressState = useCallback(
    (newPartialAddressState: AddressStateOptional) => {
      transferDispatch({
        type: 'method',
        params: {
          method: 'update',
          args: [{ addressState: newPartialAddressState }]
        }
      })
    },
    [transferDispatch]
  )

  const selectPrivacyPoolsRecipient = useCallback(
    (seedId: string | null) => {
      transferDispatch({
        type: 'method',
        params: { method: 'update', args: [{ privacyPoolsRecipient: seedId }] }
      })
    },
    [transferDispatch]
  )

  const onRecipientAddressUnknownAgree = useCallback(() => {
    transferDispatch({
      type: 'method',
      params: {
        method: 'update',
        args: [{ isRecipientAddressUnknownAgreed: true }]
      }
    })
  }, [transferDispatch])

  const addressInputState = useAddressInput({
    addressState: {
      ...addressState,
      fieldValue: addressStateFieldValue
    },
    overwriteValidationFieldValue: addressState.fieldValue,
    setAddressState,
    overwriteValidation: validationFormMsgs.recipientAddress,
    isDomainVerifiedByColibri: verifiedDomainsStatus[addressStateFieldValue.trim()] === 'VERIFIED'
  })

  /**
   * True if the user has pending user requests and there is nothing to send in the form
   * (no amount set and no NFT selected).
   * Used to allow the user to open the SignAccountOp window to sign the requests.
   */
  const isSendingBatch =
    accountUserRequests.length > 0 &&
    !transferState.amount &&
    !selectedNft &&
    visibleUserRequests.length > 0

  const submitButtonText = useMemo(() => {
    const callsCount = getCallsCount(isSendingBatch ? accountUserRequests : networkUserRequests)

    if (!callsCount) {
      return t('Proceed')
    }

    return t('Proceed ({{count}})', {
      count: callsCount
    })
  }, [accountUserRequests, isSendingBatch, networkUserRequests, t])

  const isCheckingPrivacyPoolsDeposit =
    !!privacyPoolsRecipient &&
    (isPreparingPrivacyPoolsDeposit || !!privacyPoolsDepositPrivacy?.isLoading)
  // Sending without knowing how private the deposit is asks for a hold
  const isPrivacyPoolsDepositUnchecked =
    !!privacyPoolsRecipient &&
    privacyPoolsDepositPrivacy?.rating === 'unchecked' &&
    !privacyPoolsDepositPrivacy.isLoading

  const isTransferFormValid = useMemo(() => {
    // No address to validate, but the deposit calls and its privacy check take a while,
    // and the recipient has to be acknowledged
    if (privacyPoolsRecipient)
      return (
        !!isFormValid &&
        !isCheckingPrivacyPoolsDeposit &&
        !privacyPoolsDepositError &&
        isPrivacyPoolsDepositAcknowledged
      )

    return !!(isTopUp
      ? isFormValid
      : isFormValid && addressInputState.validation.severity !== 'error')
  }, [
    addressInputState.validation.severity,
    isFormValid,
    isTopUp,
    privacyPoolsRecipient,
    isCheckingPrivacyPoolsDeposit,
    privacyPoolsDepositError,
    isPrivacyPoolsDepositAcknowledged
  ])

  const resetTransferForm = useCallback(() => {
    transferDispatch({
      type: 'method',
      params: { method: 'resetForm', args: [] }
    })
    recipientMenuClosedAutomatically.current = false
  }, [transferDispatch])

  const addTransaction = useCallback(
    (executionType: RequestExecutionType) => {
      if (isSendingBatch) {
        const request = visibleUserRequests.find((r) => r.kind === 'calls')

        if (!request) {
          addToast(
            t('Failed to open batch. If this error persists please reject it from the dashboard.'),
            { type: 'error' }
          )
          return
        }

        requestsDispatch({
          type: 'method',
          params: {
            method: 'setCurrentUserRequestById',
            args: [request.id]
          }
        })
        // Side-panel routing only auto-navigates on request id changes. Re-opening the
        // same queued batch from Send must navigate explicitly.
        if (shouldRenderRequestInPanel) {
          const targetRoute = getRouteForUserRequest({
            currentUserRequest: request,
            transferState
          })
          if (targetRoute) navigate(targetRoute)
        }
        return
      }

      const buildRequest = getTransferBuildRequest({
        selectedNft: transferState.selectedNft,
        selectedToken: transferState.selectedToken,
        amount: transferState.amount,
        amountInFiat: amountInFiatBigInt, // used only for topUp calcs
        recipientAddress: isTopUp ? FEE_COLLECTOR : getAddressFromAddressState(addressState),
        recipientDomain: getResolvedDomainName(domains, addressState),
        executionType,
        privacyPoolsSeedId: privacyPoolsRecipient || undefined
      })

      if (isFormValid && buildRequest) {
        // Proceed in OneClick txn
        if (executionType === 'open-request-window') {
          // one click mode opens signAccountOp if more than 1 req in batch
          if (!!account?.safeCreation || networkUserRequests.length > 0) {
            requestsDispatch({
              type: 'method',
              params: { method: 'build', args: [buildRequest] }
            })
            if (isPopup) window.close()
          } else {
            openEstimationModalAndDispatch()
          }
          return
        }

        // Batch
        requestsDispatch({
          type: 'method',
          params: { method: 'build', args: [buildRequest] }
        })

        setShowAddedToBatch(true)
        setLatestBatchedNetwork(transferState.selectedChainId)

        resetTransferForm()
      }
    },
    [
      isSendingBatch,
      isFormValid,
      transferState,
      amountInFiatBigInt,
      visibleUserRequests,
      requestsDispatch,
      addToast,
      t,
      isTopUp,
      addressState,
      resetTransferForm,
      networkUserRequests.length,
      openEstimationModalAndDispatch,
      account?.safeCreation,
      navigate,
      shouldRenderRequestInPanel,
      domains,
      privacyPoolsRecipient
    ]
  )

  const isSignAccountOpInProgress = useMemo(() => {
    if (!account || !userRequests.length || !selectedChainId) return false

    const signAccountOpRequest = userRequests.find(
      (r) =>
        r.kind === 'calls' &&
        r.meta.accountAddr === account.addr &&
        r.meta.chainId === selectedChainId
    ) as CallsUserRequest | undefined
    return !!signAccountOpRequest?.signAccountOp.isSignAndBroadcastInProgress
  }, [account, selectedChainId, userRequests])

  const buttons = useMemo(() => {
    const proceedButtons = (
      <Buttons
        handleSubmitForm={(isOneClickMode) =>
          addTransaction(isOneClickMode ? 'open-request-window' : 'queue')
        }
        proceedBtnText={submitButtonText}
        isBatchDisabled={isSendingBatch || isSignAccountOpInProgress}
        isNotReadyToProceed={!isSendingBatch && !isTransferFormValid}
        // See `isTransferFormValid`
        isLoading={isCheckingPrivacyPoolsDeposit}
        signAccountOpErrors={[]}
        networkUserRequests={networkUserRequests}
        isLocalStateOutOfSync={isLocalStateOutOfSync}
        shouldHoldToProceed={
          isPrivacyPoolsDepositUnchecked || !!validationFormMsgs.recipientAddress.shouldHold
        }
        // A Privacy Pools account is not an unknown address to agree to
        onRecipientAddressUnknownAgree={
          privacyPoolsRecipient ? undefined : onRecipientAddressUnknownAgree
        }
      />
    )

    if (isTopUp || !privacyPoolsRecipient) return proceedButtons

    // Right above the buttons it unlocks
    return (
      // Stretched, so the buttons keep their full width in the narrow (compact) footer
      <View style={{ alignSelf: 'stretch' }}>
        <PrivacyPoolsDepositAcknowledgement
          isAcknowledged={isPrivacyPoolsDepositAcknowledged}
          onAcknowledgedChange={setIsPrivacyPoolsDepositAcknowledged}
          style={spacings.mbSm}
        />
        {proceedButtons}
      </View>
    )
  }, [
    isTopUp,
    isPrivacyPoolsDepositAcknowledged,
    submitButtonText,
    isSendingBatch,
    isSignAccountOpInProgress,
    isTransferFormValid,
    networkUserRequests,
    isLocalStateOutOfSync,
    validationFormMsgs.recipientAddress.shouldHold,
    onRecipientAddressUnknownAgree,
    addTransaction,
    privacyPoolsRecipient,
    isCheckingPrivacyPoolsDeposit,
    isPrivacyPoolsDepositUnchecked
  ])

  const handleGoBackPress = useCallback(() => {
    if (!isRequestWindow) {
      navigate(ROUTES.dashboard)
    } else {
      if (!account) return

      requestsDispatch({
        type: 'method',
        params: {
          method: 'removeUserRequests',
          args: [[`${account.addr}-transfer-sign`]]
        }
      })
    }
  }, [navigate, requestsDispatch, account])

  const onBatchAddedPrimaryButtonPress = useCallback(() => {
    transferDispatch({
      type: 'method',
      params: {
        method: 'destroyLatestBroadcastedAccountOp',
        args: []
      }
    })
    navigate(WEB_ROUTES.dashboard)
  }, [transferDispatch, navigate])
  const onBatchAddedSecondaryButtonPress = useCallback(() => {
    transferDispatch({
      type: 'method',
      params: {
        method: 'destroyLatestBroadcastedAccountOp',
        args: []
      }
    })
    setShowAddedToBatch(false)
  }, [transferDispatch, setShowAddedToBatch])

  if (displayedView === 'loading') {
    return (
      <View style={[flexbox.flex1, flexbox.justifyCenter, flexbox.alignCenter]}>
        <Spinner />
      </View>
    )
  }

  // Read from the sent op, as the form and its recipient are reset after sending
  const privacyPoolsEntrypoint = latestBroadcastedAccountOp
    ? getPrivacyPoolsChainConfig(latestBroadcastedAccountOp.chainId)?.entrypointAddress
    : undefined
  const wasSentToPrivacyPoolsAccount =
    !!privacyPoolsEntrypoint &&
    !!latestBroadcastedAccountOp?.calls.some(
      ({ to }) => to?.toLowerCase() === privacyPoolsEntrypoint.toLowerCase()
    )

  if (displayedView === 'track') {
    return (
      <TrackProgress
        onPrimaryButtonPress={navigateOut}
        secondaryButtonText={t('Add more')}
        handleClose={() => {
          transferDispatch({
            type: 'method',
            params: {
              method: 'destroyLatestBroadcastedAccountOp',
              args: []
            }
          })
        }}
      >
        {submittedAccountOp?.status === AccountOpStatus.BroadcastedButNotConfirmed && (
          <InProgress title={isTopUp ? t('Confirming your top-up') : t('Confirming your transfer')}>
            <Text fontSize={16} weight="medium" appearance="secondaryText">
              {t('Almost there!')}
            </Text>
          </InProgress>
        )}

        {(submittedAccountOp?.status === AccountOpStatus.Success ||
          submittedAccountOp?.status === AccountOpStatus.UnknownButPastNonce) &&
          (wasSentToPrivacyPoolsAccount ? (
            // Like the Privacy Pools account's own Send, with a random heading
            <PrivacyPoolsCompleted
              flow="deposit"
              symbol={latestBroadcastedToken?.symbol}
              explorerLink={explorerLink}
            />
          ) : (
            <Completed
              title={isTopUp ? t('Top up ready!') : t('Transfer done!')}
              titleSecondary={
                isTopUp
                  ? t('You can now use your gas tank')
                  : latestBroadcastedNft
                    ? t('{{name}} #{{tokenId}} delivered!', {
                        name: latestBroadcastedNft.collectionName || t('NFT'),
                        tokenId: getVisibleNftTokenId(latestBroadcastedNft.tokenId.toString())
                      })
                    : t('{{symbol}} delivered!', {
                        symbol: latestBroadcastedToken?.symbol || 'Token'
                      })
              }
              explorerLink={explorerLink}
              openExplorerText="View Transfer"
            />
          ))}
        {/*
            Note: It's very unlikely for Transfer or Top-Up to fail. That's why we show a predefined error message.
            If it does fail, we need to retrieve the broadcast error from the main controller and display it here.
          */}
        {(submittedAccountOp?.status === AccountOpStatus.Failure ||
          submittedAccountOp?.status === AccountOpStatus.Rejected ||
          submittedAccountOp?.status === AccountOpStatus.BroadcastButStuck) && (
          <Failed
            title={t('Something went wrong!')}
            errorMessage={
              isTopUp
                ? t(
                    'Unable to top up the Gas tank. Please try again later or contact Ambire support.'
                  )
                : t(
                    "We couldn't complete your transfer. Please try again later or contact Ambire support."
                  )
            }
          />
        )}
      </TrackProgress>
    )
  }

  if (displayedView === 'batch') {
    return (
      <BatchAdded
        title={isTopUp ? t('Top Up Gas Tank') : t('Send')}
        callsCount={batchNetworkUserRequestsCount}
        primaryButtonText={t('Open dashboard')}
        secondaryButtonText={t('Add more')}
        onPrimaryButtonPress={onBatchAddedPrimaryButtonPress}
        onSecondaryButtonPress={onBatchAddedSecondaryButtonPress}
      />
    )
  }

  return (
    <Wrapper>
      <Content buttons={buttons}>
        {transferState?.isInitialized ? (
          <View>
            <ScrollableWrapper
              style={flexbox.flex1}
              contentContainerStyle={[
                flexbox.flex1,
                // The outer Content scroll already pads both sides, so the inner scrollbar
                // gutter would only narrow the form on the right
                spacings.pr0,
                isTopUp ? { maxWidth: '100%', width: '100%' } : {}
              ]}
            >
              <View style={[flexbox.directionRow, flexbox.alignCenter, spacings.mbSm]}>
                <PanelBackButton onPress={handleGoBackPress} />
                <PanelTitle title={isTopUp ? t('Top up Gas Tank') : t('Send')} />
                <View style={{ width: 40 }} />
              </View>
              <SendForm
                addressInputState={addressInputState}
                canUseGasTank={canUseGasTank}
                amountErrorMessage={validationFormMsgs.amount.message || ''}
                amountErrorSeverity={validationFormMsgs.amount.severity}
                amountAdjustmentInfo={transferState.amountAdjustmentInfo}
                isRecipientAddressUnknown={isRecipientAddressUnknown}
                isRecipientHumanizerKnownTokenOrSmartContract={
                  isRecipientHumanizerKnownTokenOrSmartContract
                }
                amountFieldValue={amountFieldValue}
                setAmountFieldValue={setAmountFieldValue}
                addressStateFieldValue={addressStateFieldValue}
                setAddressStateFieldValue={setAddressStateFieldValue}
                privacyPoolsAccounts={privacyPoolsAccounts}
                onSelectPrivacyPoolsRecipient={selectPrivacyPoolsRecipient}
              />
            </ScrollableWrapper>
            {isTopUp && !canUseGasTank && (
              <View style={spacings.ptLg}>
                <Alert
                  type="warning"
                  title={
                    <Trans>
                      The Gas Tank is exclusively available for Smart Accounts. It lets you pre-pay
                      for network fees using stable coins and other tokens and use the funds on any
                      chain.{' '}
                      <Pressable
                        onPress={async () => {
                          try {
                            await openInTab({
                              url: 'https://help.ambire.com/en/articles/13752152-what-is-the-gas-tank'
                            })
                          } catch {
                            addToast("Couldn't open link", { type: 'error' })
                          }
                        }}
                      >
                        <Text appearance="warningText" underline>
                          {t('Learn more')}
                        </Text>
                      </Pressable>
                      .
                    </Trans>
                  }
                  isTypeLabelHidden
                />
              </View>
            )}
            {isTopUp && canUseGasTank && (
              <View style={spacings.ptLg}>
                <Alert
                  type="warning"
                  title={t('Gas Tank deposits cannot be withdrawn')}
                  isTypeLabelHidden
                />
              </View>
            )}
          </View>
        ) : (
          <SkeletonLoader
            width={640}
            height={420}
            appearance="primaryBackground"
            style={{ marginLeft: 'auto', marginRight: 'auto' }}
          />
        )}
      </Content>
      <GasTankInfoModal
        id="gas-tank-info"
        sheetRef={gasTankSheetRef}
        closeBottomSheet={closeGasTankInfoBottomSheet}
        onPrimaryButtonPress={closeGasTankInfoBottomSheet}
        portfolio={portfolio}
        account={account}
      />
      <Suspense fallback={null}>
        <Estimation
          updateType="Transfer&TopUp"
          estimationModalRef={estimationModalRef}
          closeEstimationModal={closeEstimationModalAndDispatch}
          hasProceeded={hasProceeded}
          signAccountOpController={signAccountOpController}
          Modals={Modals}
          serviceFee={privacyPoolsDepositFee}
        />
      </Suspense>
    </Wrapper>
  )
}

export default React.memo(TransferScreen)
