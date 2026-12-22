import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { EstimationStatus } from '@ambire-common/controllers/estimation/types'
import { Key } from '@ambire-common/interfaces/keystore'
import { ISignAccountOpController, SigningStatus } from '@ambire-common/interfaces/signAccountOp'
import { isCancelAccountOp } from '@ambire-common/libs/accountOp/cancel'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import useCallSignAccountOpMethod, {
  getSignAccountOpType
} from '@common/hooks/useCallSignAccountOpMethod'
import useController from '@common/hooks/useController'
import useDappVerificationHoldButtonType from '@common/hooks/useDappVerificationHoldButtonType'
import useExtremeGasFeeWarning from '@common/hooks/useExtremeGasFeeWarning'
import usePrevious from '@common/hooks/usePrevious'
import useSigningAuth from '@common/hooks/useSigningAuth'
import useLedger from '@common/modules/hardware-wallets/hooks/useLedger'
import { ensureTrezorSuiteInfoSeen } from '@common/modules/hardware-wallets/components/TrezorSuiteInfoSheet/trezorSuiteInfoPrompt'
import useOneKey from '@common/modules/hardware-wallets/hooks/useOneKey'
import useQrSigningFlow from '@common/modules/hardware-wallets/hooks/useQrSigningFlow'
import { OneClickEstimationProps } from '@common/modules/sign-account-op/components/OneClick/Estimation/Estimation'
import { playHaptic } from '@common/services/haptics'
import { getIsSignLoading } from '@web/modules/sign-account-op/utils/helpers'

import type { SignAccountOpUpdateProps } from '@ambire-common/controllers/signAccountOp/types'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'
type ButtonMode = OneClickEstimationProps['updateType'] | 'Sign' | 'HW' | 'Safe'

const PRIMARY_BUTTON_LABELS: Record<
  ButtonMode,
  { default: string; isLoading: string; config?: string }
> = {
  'Swap&Bridge': {
    default: 'Swap',
    isLoading: 'Swapping...'
  },
  'Transfer&TopUp': {
    default: 'Send',
    isLoading: 'Sending...'
  },
  Sign: {
    default: 'Sign',
    isLoading: 'Signing...'
  },
  HW: {
    default: 'Begin signing',
    isLoading: 'Signing...'
  },
  Safe: {
    default: 'Begin signing',
    isLoading: 'Close signing'
  },
  SafeOwnerApproval: {
    default: 'Approve',
    isLoading: 'Approving...'
  }
}

type Props = {
  handleUpdateStatus: (status: SigningStatus) => void
  handleUpdate: (params: SignAccountOpUpdateProps) => void
  signAccountOpState: ISignAccountOpController | null
  isOneClickSign?: boolean
  updateType?: OneClickEstimationProps['updateType'] | undefined
  hasReachedBottom?: boolean | null
  /**
   * Called when a Safe "Sign & Close" is done and the request should close
   */
  onSafeSignComplete?: () => void
}

/**
 * How long the success state after a Safe "Sign & Close" stays visible, including its entry
 * and exit animations. The request closes once the exit animation ends. Short, so
 * "Sign & Close" still feels like a one-click action, but long enough to read the message
 */
export const SAFE_SIGN_AND_CLOSE_SUCCESS_DURATION_MS = 1300

/**
 * How long after `closesAt` the request closes anyway when the exit animation never reports
 * that it ended, e.g. animations paused in a hidden window
 */
export const SAFE_SIGN_AND_CLOSE_FALLBACK_DELAY_MS = 1000

/**
 * A Safe signature added with "Sign & Close", while more signatures are still needed
 * before the transaction can be sent
 */
export type SafeSignatureAddedState = {
  accountOpId: string
  signedCount: number
  threshold: number
  /**
   * When the exit animation of the success state ends and the request closes (ms since epoch)
   */
  closesAt: number
}

const selectNetworks = (state: AllControllersMappingType['NetworksController']) => state.networks

const useSign = ({
  handleUpdateStatus,
  signAccountOpState,
  handleUpdate,
  isOneClickSign,
  updateType = undefined,
  hasReachedBottom,
  onSafeSignComplete
}: Props) => {
  const { t } = useTranslation()
  const { state: networks } = useController('NetworksController', selectNetworks)
  const { dispatch: mainControllerDispatch } = useController('MainController')
  const {
    state: { accountStates }
  } = useController('AccountsController')
  const [isChooseSignerShown, setIsChooseSignerShown] = useState(false)
  const [showSafeSigners, setShowSafeSigners] = useState(false)
  const [isChooseFeePayerKeyShown, setIsChooseFeePayerKeyShown] = useState(false)
  const [shouldDisplayLedgerConnectModal, setShouldDisplayLedgerConnectModal] = useState(false)
  const [shouldDisplayQrSigningModal, setShouldDisplayQrSigningModal] = useState(false)
  const [acknowledgedBannersKey, setAcknowledgedBannersKey] = useState<string | null>(null)
  const [acknowledgedNewFeePayer, setAcknowledgedNewFeePayer] = useState<string | null>(null)
  const safeSignAndCloseRequest = useRef<{
    accountOpId: string
    signingKeyAddr: Key['addr']
  } | null>(null)
  const [safeSignatureAdded, setSafeSignatureAdded] = useState<SafeSignatureAddedState | null>(null)
  const onSafeSignCompleteRef = useRef(onSafeSignComplete)
  const hasClosedAfterSafeSignatureAddedRef = useRef(false)
  const prevIsChooseSignerShown = usePrevious(isChooseSignerShown)
  const { isLedgerConnected } = useLedger()
  const { ensureOneKeyAccess } = useOneKey()
  const {
    currentRequest,
    signingStep,
    moveToResponseScan,
    moveBack,
    submitSignatureResponse,
    signingCleanup
  } = useQrSigningFlow()

  const {
    sheetRef: signingAuthSheetRef,
    requestSigningAuth,
    cancelSigningAuth,
    signingAuthProps
  } = useSigningAuth({
    requirement: signAccountOpState?.signingAuthRequirement,
    requestId: signAccountOpState?.accountOp.id
  })

  const currentBannersKey = useMemo(
    () => JSON.stringify(signAccountOpState?.banners || []),
    [signAccountOpState?.banners]
  )
  // Executing a Safe from an EOA that never paid for it publicly links the two forever,
  // so it asks for a hold. Only the executing transaction is paid, not a signature.
  // Once held for a payer, the hold is not asked again for it, so the sign button can show
  // its loading state, but switching to another new payer asks for it again
  const feePayer = signAccountOpState?.accountOp.gasFeePayment?.paidBy ?? null
  const isFeePayerNewToSafe =
    !!signAccountOpState?.isFeePayerNotLinkedToSafe && !!signAccountOpState?.canBroadcast
  const isLinkingNewFeePayerToSafe = isFeePayerNewToSafe && acknowledgedNewFeePayer !== feePayer
  // Changes with everything the user holds for, so a hold button that stays on the screen after
  // a hold starts over
  const holdToProceedKey = `${currentBannersKey}:${isFeePayerNewToSafe ? feePayer : ''}`
  const shouldHoldToProceed =
    (!!signAccountOpState?.banners.length && acknowledgedBannersKey !== currentBannersKey) ||
    isLinkingNewFeePayerToSafe
  const holdToProceedButtonType = useDappVerificationHoldButtonType(signAccountOpState?.banners)
  const shouldShowSafeSigners = showSafeSigners && !shouldHoldToProceed

  const [slowRequest, setSlowRequest] = useState<boolean>(false)
  const [slowPaymasterRequest, setSlowPaymasterRequest] = useState<boolean>(true)
  const [acknowledgedWarnings, setAcknowledgedWarnings] = useState<string[]>([])
  const { ref: warningModalRef, open: openWarningModal, close: closeWarningModal } = useSheetRef()
  const {
    ref: gasFeeUpdatedModalRef,
    open: openGasFeeUpdatedModal,
    close: closeGasFeeUpdatedModal
  } = useSheetRef()

  const hasEstimation = useMemo(
    () =>
      signAccountOpState?.isInitialized &&
      !!signAccountOpState?.gasPrices &&
      !signAccountOpState.estimation.error,
    [
      signAccountOpState?.estimation?.error,
      signAccountOpState?.gasPrices,
      signAccountOpState?.isInitialized
    ]
  )

  useEffect(() => {
    // Ensures user can re-open the modal, if previously being closed, e.g.
    // there is an error (modal closed), but user opts-in sign again (open it).
    const isModalStillOpen = isChooseSignerShown && prevIsChooseSignerShown
    // These errors get displayed in the UI (in the <Warning /> component),
    // so in case of an error, closing the signer key selection modal is needed,
    // otherwise errors will be displayed behind the modal overlay.
    if (isModalStillOpen && !!signAccountOpState?.errors.length) {
      setIsChooseSignerShown(false)
    }
  }, [isChooseSignerShown, prevIsChooseSignerShown, signAccountOpState?.errors.length])

  const isSignLoading = getIsSignLoading(signAccountOpState?.status)

  useEffect(() => {
    const timeout = setTimeout(() => {
      // set the request to slow if the state is not init (no estimation)
      // or the gas prices haven't been fetched
      if (!signAccountOpState?.isInitialized || !signAccountOpState?.gasPrices) {
        setSlowRequest(true)
      }
    }, 5000)

    if (signAccountOpState?.isInitialized && !!signAccountOpState?.gasPrices) {
      clearTimeout(timeout)
      setSlowRequest(false)
    }

    return () => {
      clearTimeout(timeout)
    }
  }, [signAccountOpState?.isInitialized, signAccountOpState?.gasPrices])

  useEffect(() => {
    const timeout = setTimeout(() => {
      if (slowPaymasterRequest) return

      if (signAccountOpState?.status?.type === SigningStatus.WaitingForPaymaster) {
        setSlowPaymasterRequest(true)
        openWarningModal()
      }
    }, 3000)

    if (signAccountOpState?.status?.type !== SigningStatus.WaitingForPaymaster) {
      clearTimeout(timeout)
      setSlowPaymasterRequest(false)
      if (slowPaymasterRequest) closeWarningModal()
    }

    return () => {
      clearTimeout(timeout)
    }
  }, [closeWarningModal, openWarningModal, signAccountOpState?.status?.type, slowPaymasterRequest])

  const network = useMemo(() => {
    return networks.find((n) => n.chainId === signAccountOpState?.accountOp?.chainId)
  }, [networks, signAccountOpState?.accountOp?.chainId])

  const signingKeyType = signAccountOpState?.accountOp?.signingKeyType
  const feePayerKeyType = signAccountOpState?.accountOp?.gasFeePayment?.paidByKeyType
  const canChangeSigningKey = !!signAccountOpState?.canChangeSigningKey
  // Adding a Safe owner's signature before the threshold is reached sends nothing, so the
  // fee payer's device isn't needed until the transaction is executed
  const feePayerKeyTypeToSignWith = signAccountOpState?.isCollectingSafeSignatureOnly
    ? null
    : feePayerKeyType

  const getIsKeyTypeInvolved = useCallback(
    (keyType: Key['type']) => {
      // if we're broadcasting with this key type, return true
      if (feePayerKeyTypeToSignWith === keyType) return true

      // if the account is not a Safe, check the txn signer
      if (!signAccountOpState?.account.safeCreation) return signingKeyType === keyType

      // if it's a Safe, check all the signers
      return !!signAccountOpState.accountOp.signers?.find((s) => s.type === keyType)
    },
    [
      signAccountOpState?.account.safeCreation,
      signAccountOpState?.accountOp.signers,
      signingKeyType,
      feePayerKeyTypeToSignWith
    ]
  )

  const isAtLeastOneOfTheKeysInvolvedLedger = useMemo(
    () => getIsKeyTypeInvolved('ledger'),
    [getIsKeyTypeInvolved]
  )
  const isAtLeastOneOfTheKeysInvolvedOneKey = useMemo(
    () => getIsKeyTypeInvolved('onekey'),
    [getIsKeyTypeInvolved]
  )
  const isAtLeastOneOfTheKeysInvolvedTrezor = useMemo(
    () => getIsKeyTypeInvolved('trezor'),
    [getIsKeyTypeInvolved]
  )

  const handleDismissLedgerConnectModal = useCallback(() => {
    setShouldDisplayLedgerConnectModal(false)
  }, [])

  const handleQrSigningFlowOnClosePressed = useCallback(
    () => setShouldDisplayQrSigningModal(false),
    []
  )

  const handleQrSigningFlowOnContinuePressed = moveToResponseScan
  const handleQrSigningFlowOnBackPressed = moveBack
  const handleQrSigningFlowSubmitSignatureResponse = submitSignatureResponse

  const handleQrSigningFlowOnRejectPressed = useCallback(() => {
    signingCleanup()
    setShouldDisplayQrSigningModal(false)
  }, [signingCleanup])

  const warningToPromptBeforeSign = useMemo(
    () =>
      signAccountOpState?.warnings.find((warning) => {
        const signingType = isOneClickSign ? 'one-click-sign' : 'sign'
        const shouldPrompt = warning.promptBefore?.includes(signingType)

        if (!shouldPrompt) return false

        const isWarningAcknowledged = acknowledgedWarnings.includes(warning.id)

        return !isWarningAcknowledged
      }),
    [acknowledgedWarnings, isOneClickSign, signAccountOpState?.warnings]
  )

  const signAccountOpType = getSignAccountOpType(updateType)
  const callSignAccountOpMethod = useCallSignAccountOpMethod(signAccountOpType)

  const handleBroadcast = useCallback(() => {
    if (!signAccountOpState) return // should never happen

    mainControllerDispatch({
      type: 'method',
      params: {
        method: 'handleSignAndBroadcastAccountOp',
        // Pass the id of the accountOp the user is reviewing on screen. The
        // background compares it against the live accountOp before signing to
        // reject signing calls that were appended after this review.
        args: [signAccountOpType, signAccountOpState.fromRequestId, signAccountOpState.accountOp.id]
      }
    })
  }, [mainControllerDispatch, signAccountOpState, signAccountOpType])

  const dismissGasFeeChangedConfirmation = useCallback(() => {
    callSignAccountOpMethod('dismissGasFeeChangedConfirmation', [])
  }, [callSignAccountOpMethod])

  const handleDismissGasFeeUpdate = useCallback(() => {
    dismissGasFeeChangedConfirmation()
    closeGasFeeUpdatedModal()
  }, [dismissGasFeeChangedConfirmation, closeGasFeeUpdatedModal])

  const handleAcceptGasFeeUpdate = useCallback(() => {
    closeGasFeeUpdatedModal()
    playHaptic('commit')
    handleBroadcast()
  }, [closeGasFeeUpdatedModal, handleBroadcast])

  const getIsSigningWithInternalKey = useCallback(
    (_chosenSigningKeyTypes?: Key['type'][]) => {
      if (_chosenSigningKeyTypes?.length) return _chosenSigningKeyTypes.includes('internal')

      // A Safe is signed by whichever of its owners are imported, so any internal one counts
      if (signAccountOpState?.account.safeCreation)
        return !!signAccountOpState.accountOp.signers?.some(({ type }) => type === 'internal')

      return signingKeyType === 'internal'
    },
    [
      signAccountOpState?.account.safeCreation,
      signAccountOpState?.accountOp.signers,
      signingKeyType
    ]
  )

  // Lets the signing authentication prompt resume the very call it interrupted, without
  // handleSign having to depend on itself
  const handleSignRef = useRef<
    | ((
        _chosenSigningKeyTypes?: Key['type'][],
        _warningAccepted?: boolean,
        _chosenSigningKeyAddr?: Key['addr']
      ) => void)
    | null
  >(null)

  const handleSign = useCallback(
    (
      _chosenSigningKeyTypes?: Key['type'][],
      _warningAccepted?: boolean,
      _chosenSigningKeyAddr?: Key['addr']
    ) => {
      // Prioritize warning(s) modals over all others
      // Warning modals are not displayed in the one-click swap flow
      if (warningToPromptBeforeSign && !_warningAccepted) {
        openWarningModal()
        playHaptic('warning')
        handleUpdateStatus(SigningStatus.UpdatesPaused)
        return
      }

      // A first time recipient or dapp has to be confirmed with the password or biometrics, but
      // only when the keystore holds the signing key - a hardware wallet confirms on the device
      if (
        getIsSigningWithInternalKey(_chosenSigningKeyTypes) &&
        requestSigningAuth(() =>
          handleSignRef.current?.(_chosenSigningKeyTypes, _warningAccepted, _chosenSigningKeyAddr)
        )
      )
        return

      // The signing key update is async, so the state may still hold the old key
      // (the default signer, e.g. Ledger). Prefer the just-chosen key.
      const effectiveSigningKeyAddr =
        _chosenSigningKeyAddr ?? signAccountOpState?.accountOp.signingKeyAddr
      const isFeePayerSameAsSigner =
        effectiveSigningKeyAddr === signAccountOpState?.accountOp.gasFeePayment?.paidBy

      const chosenKeyType = _chosenSigningKeyTypes?.[0]
      const effectiveSigningKeyType = chosenKeyType ?? signAccountOpState?.accountOp.signingKeyType
      // The fee payer follows the signing key only when the just-chosen key pays the fee
      // (see update() in SignAccountOpController). Stays null while only collecting a Safe
      // owner's signature, because the fee payer's device isn't needed then
      const effectiveFeePayerKeyType =
        chosenKeyType && isFeePayerSameAsSigner && feePayerKeyTypeToSignWith
          ? chosenKeyType
          : feePayerKeyTypeToSignWith

      const isExternalQr = effectiveSigningKeyType === 'qr' || effectiveFeePayerKeyType === 'qr'
      const getIsKeyTypeInvolvedInTheJustChosenKeys = (
        keyType: Key['type'],
        isInvolvedInTheAccountOp: boolean
      ) =>
        _chosenSigningKeyTypes && _chosenSigningKeyTypes.length
          ? _chosenSigningKeyTypes.indexOf(keyType) !== -1 || effectiveFeePayerKeyType === keyType
          : isInvolvedInTheAccountOp
      const isLedgerKeyInvolvedInTheJustChosenKeys = getIsKeyTypeInvolvedInTheJustChosenKeys(
        'ledger',
        isAtLeastOneOfTheKeysInvolvedLedger
      )

      if (isLedgerKeyInvolvedInTheJustChosenKeys && !isLedgerConnected) {
        setShouldDisplayLedgerConnectModal(true)
        return
      }

      const isOneKeyKeyInvolvedInTheJustChosenKeys = getIsKeyTypeInvolvedInTheJustChosenKeys(
        'onekey',
        isAtLeastOneOfTheKeysInvolvedOneKey
      )
      const isTrezorKeyInvolvedInTheJustChosenKeys = getIsKeyTypeInvolvedInTheJustChosenKeys(
        'trezor',
        isAtLeastOneOfTheKeysInvolvedTrezor
      )

      const continueSigning = () => {
        if (
          !signAccountOpState?.account.safeCreation &&
          (signAccountOpState?.feePayerKeyStoreKeys?.length || 0) > 1 &&
          !isFeePayerSameAsSigner &&
          feePayerKeyType !== 'internal'
        ) {
          setIsChooseFeePayerKeyShown(true)
          return
        }

        if (isExternalQr) {
          // don't return here — QR flow is part of the signing itself,
          // unlike Ledger where we need to stop and wait for connection
          setShouldDisplayQrSigningModal(true)
        }

        // Signing starts here, past the warnings, key choice and password - so a Sign press that
        // only opens one of those plays no commit
        playHaptic('commit')
        handleBroadcast()
      }

      if (!isOneKeyKeyInvolvedInTheJustChosenKeys && !isTrezorKeyInvolvedInTheJustChosenKeys) {
        continueSigning()
        return
      }

      // Neither one rejects
      void (async () => {
        // When the OneKey is unplugged or the browser no longer lets Ambire use it, this opens
        // the tab the browser asks for access to a device from, instead of signing
        if (isOneKeyKeyInvolvedInTheJustChosenKeys && !(await ensureOneKeyAccess())) return
        // Trezor Suite opens to connect the Trezor, so first the user learns the ways it can
        if (isTrezorKeyInvolvedInTheJustChosenKeys && !(await ensureTrezorSuiteInfoSeen())) return

        continueSigning()
      })()
    },
    [
      signAccountOpState?.accountOp.signingKeyAddr,
      signAccountOpState?.accountOp.gasFeePayment?.paidBy,
      signAccountOpState?.feePayerKeyStoreKeys?.length,
      signAccountOpState?.account.safeCreation,
      signAccountOpState?.accountOp.signingKeyType,
      warningToPromptBeforeSign,
      feePayerKeyType,
      feePayerKeyTypeToSignWith,
      isAtLeastOneOfTheKeysInvolvedLedger,
      isLedgerConnected,
      isAtLeastOneOfTheKeysInvolvedOneKey,
      isAtLeastOneOfTheKeysInvolvedTrezor,
      ensureOneKeyAccess,
      handleBroadcast,
      openWarningModal,
      handleUpdateStatus,
      getIsSigningWithInternalKey,
      requestSigningAuth
    ]
  )

  useEffect(() => {
    handleSignRef.current = handleSign
  }, [handleSign])

  const signWithKey = useCallback(
    (signingKeyAddr: Key['addr'], _chosenSigningKeyType: Key['type']) => {
      handleUpdate({ signingKeyAddr, signingKeyType: _chosenSigningKeyType })

      // The controller keeps the signer of the pending transaction a speed up replaces,
      // so the key in the state is the one that signs, not the just-chosen one
      if (!canChangeSigningKey) {
        handleSign()
        return
      }

      // Explicitly pass the currently selected signing key, because
      // the signing key in the state might not be updated yet,
      // and Sign Account Op controller assigns a default signing upfront
      handleSign([_chosenSigningKeyType], undefined, signingKeyAddr)
    },
    [canChangeSigningKey, handleSign, handleUpdate]
  )

  const handleChangeSigningKey = useCallback(
    (signingKeyAddr: Key['addr'], chosenSigningKeyType: Key['type']) => {
      // A plain sign replaces a "Sign & Close" that never finished (e.g. a cancelled
      // password prompt), so its signature doesn't close the request
      safeSignAndCloseRequest.current = null
      signWithKey(signingKeyAddr, chosenSigningKeyType)
    },
    [signWithKey]
  )

  const handleChangeSigningKeyAndClose = useCallback(
    (signingKeyAddr: Key['addr'], chosenSigningKeyType: Key['type']) => {
      const accountOpId = signAccountOpState?.accountOp.id
      if (!accountOpId) return

      safeSignAndCloseRequest.current = {
        accountOpId,
        signingKeyAddr
      }
      signWithKey(signingKeyAddr, chosenSigningKeyType)
    },
    [signWithKey, signAccountOpState?.accountOp.id]
  )

  useEffect(() => {
    const pendingRequest = safeSignAndCloseRequest.current
    if (!pendingRequest || !signAccountOpState) return

    if (pendingRequest.accountOpId !== signAccountOpState.accountOp.id) {
      safeSignAndCloseRequest.current = null
      return
    }

    const hasSigningCompleted =
      signAccountOpState.status?.type === SigningStatus.Queued &&
      signAccountOpState.accountOp.signed?.includes(pendingRequest.signingKeyAddr)

    if (!hasSigningCompleted) return

    safeSignAndCloseRequest.current = null

    // The signature didn't reach the other owners. The request stays open,
    // where a warning tells the user about it
    if (signAccountOpState.hasSafeApiFailed) return

    // A threshold of 0 means the account state isn't loaded, so there's no count to show
    if (!signAccountOpState.threshold) {
      onSafeSignCompleteRef.current?.()
      return
    }

    const signedCount = signAccountOpState.accountOp.signed?.length || 0
    // Another owner signed while this signature was being added, so the transaction can
    // already go through. The request stays open for the user to send it
    if (signedCount >= signAccountOpState.threshold) return

    hasClosedAfterSafeSignatureAddedRef.current = false
    // Captured once, as the controller state keeps changing after the signature
    // (e.g. other owners signing) and the success state must not change under the user
    setSafeSignatureAdded({
      accountOpId: pendingRequest.accountOpId,
      signedCount,
      threshold: signAccountOpState.threshold,
      closesAt: Date.now() + SAFE_SIGN_AND_CLOSE_SUCCESS_DURATION_MS
    })
  }, [signAccountOpState])

  useEffect(() => {
    onSafeSignCompleteRef.current = onSafeSignComplete
  }, [onSafeSignComplete])

  // Another request opened in the same window must not show the success state of this one
  const currentAccountOpId = signAccountOpState?.accountOp.id
  const isSafeSignatureAddedToAnotherOp =
    !!safeSignatureAdded &&
    !!currentAccountOpId &&
    safeSignatureAdded.accountOpId !== currentAccountOpId
  const safeSignatureAddedToCurrentOp = isSafeSignatureAddedToAnotherOp ? null : safeSignatureAdded

  // Dropped for good, so it doesn't show again (and close the window) if the user
  // goes back to the request it was added to
  useEffect(() => {
    if (!isSafeSignatureAddedToAnotherOp) return

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSafeSignatureAdded(null)
  }, [isSafeSignatureAddedToAnotherOp])

  // Called by the success state once its exit animation ends, so the request doesn't close
  // while the animation is still running. Closes only once, whichever comes first of this
  // and the fallback below
  const handleSafeSignatureAddedExitEnd = useCallback(() => {
    if (hasClosedAfterSafeSignatureAddedRef.current) return

    hasClosedAfterSafeSignatureAddedRef.current = true
    onSafeSignCompleteRef.current?.()
  }, [])

  useEffect(() => {
    if (!safeSignatureAddedToCurrentOp) return

    const fallbackCloseTimeout = setTimeout(
      handleSafeSignatureAddedExitEnd,
      Math.max(0, safeSignatureAddedToCurrentOp.closesAt - Date.now()) +
        SAFE_SIGN_AND_CLOSE_FALLBACK_DELAY_MS
    )

    return () => clearTimeout(fallbackCloseTimeout)
  }, [safeSignatureAddedToCurrentOp, handleSafeSignatureAddedExitEnd])

  const handleChangeFeePayerKeyType = useCallback(
    // Done for compatibility with the select component
    (_: Key['addr'], newFeePayerKeyType: Key['type']) => {
      handleUpdate({ paidByKeyType: newFeePayerKeyType })

      if (newFeePayerKeyType === 'onekey') {
        // Same as in handleSign: a OneKey that's unplugged or no longer allowed opens the
        // authorization tab instead of failing in the background
        void ensureOneKeyAccess().then((hasOneKeyAccess) => {
          if (hasOneKeyAccess) handleBroadcast()
        })
        return
      }

      if (newFeePayerKeyType === 'trezor') {
        // Same as in handleSign: Trezor Suite opens to connect the Trezor
        void ensureTrezorSuiteInfoSeen().then((shouldContinue) => {
          if (shouldContinue) handleBroadcast()
        })
        return
      }

      handleBroadcast()
    },
    [handleBroadcast, handleUpdate, ensureOneKeyAccess]
  )

  const onSignButtonClick = useCallback(() => {
    if (!signAccountOpState) return

    setAcknowledgedBannersKey(currentBannersKey)
    // Only a click made through the linking hold counts. Collecting a Safe signature shows no hold
    // for it, and the same payer must still be held for once the Safe becomes ready to execute
    if (isLinkingNewFeePayerToSafe) setAcknowledgedNewFeePayer(feePayer)

    if (!!signAccountOpState.account.safeCreation && !signAccountOpState.canBroadcast) {
      setShowSafeSigners((prev) => (shouldHoldToProceed ? true : !prev))
      return
    }

    if (
      signAccountOpState?.accountKeyStoreKeys.length === 1 ||
      !!signAccountOpState?.account.safeCreation
    ) {
      handleSign()
      return
    }

    // A private key signs on its own in one click, so the user is not asked to pick another key
    const internalKey = signAccountOpState.accountKeyStoreKeys.find(
      (key) => key.type === 'internal'
    )
    if (internalKey) {
      handleChangeSigningKey(internalKey.addr, internalKey.type)
      return
    }

    setIsChooseSignerShown(true)
  }, [
    currentBannersKey,
    feePayer,
    handleChangeSigningKey,
    handleSign,
    isLinkingNewFeePayerToSafe,
    shouldHoldToProceed,
    signAccountOpState
  ])

  const acknowledgeWarning = useCallback(() => {
    if (!warningToPromptBeforeSign) return

    setAcknowledgedWarnings((prev) => [...prev, warningToPromptBeforeSign.id])
    closeWarningModal()
    playHaptic('commit')
    handleSign(undefined, true)
  }, [warningToPromptBeforeSign, closeWarningModal, handleSign])

  useEffect(() => {
    if (shouldDisplayLedgerConnectModal && isLedgerConnected) {
      handleDismissLedgerConnectModal()
    }
  }, [handleDismissLedgerConnectModal, shouldDisplayLedgerConnectModal, isLedgerConnected])

  const dismissWarning = useCallback(() => {
    handleUpdateStatus(SigningStatus.ReadyToSign)

    closeWarningModal()
  }, [handleUpdateStatus, closeWarningModal])

  const isViewOnly = useMemo(() => {
    // for all accounts except Safe, check if the account has keys
    const noKeysImported = signAccountOpState?.accountKeyStoreKeys.length === 0
    if (!signAccountOpState?.account.safeCreation) return noKeysImported

    // for Safe accounts, do not treat accounts that are not deployed
    // on the network as view only as it will mislead the user into
    // thinking that the account is deployed but no owners have been
    // imported
    const isDeployed =
      !!accountStates[signAccountOpState?.account.addr]?.[
        signAccountOpState?.accountOp.chainId.toString()
      ]?.isDeployed

    // smart account owners approve with a transaction of their own instead of a key
    const hasSmartAccountOwners = !!signAccountOpState.safeSmartAccountOwners.length

    return isDeployed && noKeysImported && !hasSmartAccountOwners
  }, [
    signAccountOpState?.safeSmartAccountOwners,
    signAccountOpState?.accountKeyStoreKeys,
    accountStates,
    signAccountOpState?.account,
    signAccountOpState?.accountOp.chainId
  ])

  const isAtLeastOneOfTheKeysInvolvedExternal = useMemo(
    () =>
      (!!signingKeyType && signingKeyType !== 'internal') ||
      (!!feePayerKeyType && feePayerKeyType !== 'internal'),
    [feePayerKeyType, signingKeyType]
  )

  const renderedButNotNecessarilyVisibleModal:
    | 'warnings'
    | 'gas-fee-updated'
    | 'ledger-connect'
    | 'hw-sign'
    | 'qr-sign'
    | null = useMemo(() => {
    const activeSigningKeyType = signAccountOpState?.activeSigningKeyType
    // QR and NFC keys have their own modals, so the HW signing modal isn't used for them
    const isHardwareWalletSigningActive =
      !!activeSigningKeyType && !['internal', 'qr', 'nfc'].includes(activeSigningKeyType)

    // Prioritize warning(s) modals over all others
    if (
      warningToPromptBeforeSign ||
      // We render the warning modal if the paymaster is loading, but
      // don't display it to the user until the paymaster has been loading for too long.
      // This is required because opening the modal isn't possible if it isn't rendered.
      // Not while a hardware wallet is mid-flow (e.g. between the 7702 authorization and
      // the transaction): the HW signing modal stays rendered instead, so it doesn't hide
      // and reappear, and it shows the slow paymaster message itself
      (signAccountOpState?.status?.type === SigningStatus.WaitingForPaymaster &&
        !isHardwareWalletSigningActive)
    )
      return 'warnings'

    if (signAccountOpState?.gasFeeChangedConfirmationRequired) return 'gas-fee-updated'

    if (shouldDisplayLedgerConnectModal) return 'ledger-connect'

    const hasActiveQrFlow = !!currentRequest || (!!signingStep && signingStep !== 'idle')

    if (shouldDisplayQrSigningModal || hasActiveQrFlow) return 'qr-sign'

    if (isAtLeastOneOfTheKeysInvolvedExternal) return 'hw-sign'

    return null
  }, [
    currentRequest,
    isAtLeastOneOfTheKeysInvolvedExternal,
    shouldDisplayLedgerConnectModal,
    shouldDisplayQrSigningModal,
    signAccountOpState?.activeSigningKeyType,
    signAccountOpState?.gasFeeChangedConfirmationRequired,
    signAccountOpState?.status?.type,
    signingStep,
    warningToPromptBeforeSign
  ])

  const isSignedSafeWaitingForNonce = useMemo(() => {
    if (
      !signAccountOpState?.account.safeCreation ||
      signAccountOpState.canBroadcast ||
      signAccountOpState.threshold === 0
    )
      return false

    return (signAccountOpState.accountOp.signed?.length || 0) >= signAccountOpState.threshold
  }, [
    signAccountOpState?.account.safeCreation,
    signAccountOpState?.accountOp.signed?.length,
    signAccountOpState?.canBroadcast,
    signAccountOpState?.threshold
  ])

  const isSpeedUpTransaction = !!signAccountOpState?.accountOp.meta?.speedUp?.enabled
  const isCancelTransaction =
    !!signAccountOpState && isCancelAccountOp(signAccountOpState.accountOp)
  const isReplacingPendingAccountOp = !!signAccountOpState?.earlierPendingAccountOp?.isReplacing

  const primaryButtonText = useMemo(() => {
    // Replaces Sign, Execute and Begin signing, so it's clear the pending transaction gets replaced.
    // Not for a Safe cancel: it's a new Safe transaction, so the owners sign it before executing
    if (isCancelTransaction && !signAccountOpState?.account.safeCreation)
      return isSignLoading ? t('Canceling...') : t('Cancel transaction')
    if (isSpeedUpTransaction && !isCancelTransaction)
      return isSignLoading ? t('Speeding up...') : t('Speed up')
    if (isReplacingPendingAccountOp) return isSignLoading ? t('Replacing...') : t('Replace')

    let buttonLabelType: ButtonMode =
      updateType || (isAtLeastOneOfTheKeysInvolvedExternal ? 'HW' : 'Sign')

    if (signAccountOpState?.account.safeCreation) {
      if (signAccountOpState.canBroadcast || isSignedSafeWaitingForNonce) {
        // the "Safe" term for broadcast is called "Execute"
        return isSignLoading ? 'Executing...' : 'Execute'
      }

      // always use the default state of Safes
      return !shouldShowSafeSigners
        ? PRIMARY_BUTTON_LABELS['Safe'].default
        : PRIMARY_BUTTON_LABELS['Safe'].isLoading
    }

    return t(
      isSignLoading
        ? PRIMARY_BUTTON_LABELS[buttonLabelType].isLoading
        : PRIMARY_BUTTON_LABELS[buttonLabelType].default
    )
  }, [
    isSpeedUpTransaction,
    isCancelTransaction,
    isReplacingPendingAccountOp,
    isAtLeastOneOfTheKeysInvolvedExternal,
    isSignLoading,
    t,
    updateType,
    signAccountOpState?.account.safeCreation,
    signAccountOpState?.canBroadcast,
    isSignedSafeWaitingForNonce,
    shouldShowSafeSigners
  ])

  const holdToSignButtonText = useMemo(() => {
    if (!signAccountOpState?.account.safeCreation) return t('Hold to sign')

    const isSafeReadyToExecute =
      signAccountOpState.threshold === 1 ||
      signAccountOpState.canBroadcast ||
      isSignedSafeWaitingForNonce

    // the "Safe" term for broadcast is called "Execute"
    return isSafeReadyToExecute ? t('Hold to execute') : t('Hold to proceed')
  }, [
    signAccountOpState?.account.safeCreation,
    signAccountOpState?.threshold,
    signAccountOpState?.canBroadcast,
    isSignedSafeWaitingForNonce,
    t
  ])

  // When being done, there is a corner case if the sign succeeds, but the broadcast fails.
  // If so, the "Sign" button should NOT be disabled, so the user can retry broadcasting.
  const notReadyToSignButAlsoNotDone =
    !signAccountOpState?.readyToSign && signAccountOpState?.status?.type !== SigningStatus.Done

  const {
    isActive: isExtremeGasFeeActive,
    isProceedDelayed: isExtremeGasFeeProceedDelayed,
    remainingSeconds: extremeGasFeeProceedDelaySeconds
  } = useExtremeGasFeeWarning(signAccountOpState, signAccountOpState?.accountOp.chainId)

  // View-only accounts can't sign, so skip the delay UX.
  const isExtremeGasFeeProceedDelayedForSign = isExtremeGasFeeProceedDelayed && !isViewOnly

  const isSignDisabled = useMemo(() => {
    return (
      isViewOnly ||
      isSignLoading ||
      signAccountOpState?.isHumanizing ||
      notReadyToSignButAlsoNotDone ||
      !signAccountOpState?.readyToSign ||
      (signAccountOpState && signAccountOpState.estimation.status === EstimationStatus.Loading) ||
      isSignedSafeWaitingForNonce ||
      isExtremeGasFeeProceedDelayedForSign
    )
  }, [
    isViewOnly,
    isSignLoading,
    isExtremeGasFeeProceedDelayedForSign,
    isSignedSafeWaitingForNonce,
    notReadyToSignButAlsoNotDone,
    signAccountOpState
  ])

  const isSafeFeePayerChoiceRequired = !!signAccountOpState?.isSafeFeePayerChoiceRequired

  const disabledReason = useMemo(() => {
    if (isSafeFeePayerChoiceRequired) {
      return t('Choose who pays the fee to execute this transaction.')
    }

    if (isExtremeGasFeeProceedDelayedForSign) {
      return t('Please wait {{seconds}}s to review the high network fee.', {
        seconds: extremeGasFeeProceedDelaySeconds
      })
    }

    return typeof hasReachedBottom === 'boolean' && !hasReachedBottom
      ? t('Scroll to the bottom of the transaction overview to sign.')
      : undefined
  }, [
    extremeGasFeeProceedDelaySeconds,
    hasReachedBottom,
    isExtremeGasFeeProceedDelayedForSign,
    isSafeFeePayerChoiceRequired,
    t
  ])

  const signButtonText = useMemo(() => {
    if (isExtremeGasFeeProceedDelayedForSign) {
      return t('Wait {{seconds}}s', { seconds: extremeGasFeeProceedDelaySeconds })
    }

    return primaryButtonText
  }, [extremeGasFeeProceedDelaySeconds, isExtremeGasFeeProceedDelayedForSign, primaryButtonText, t])

  const bundlerNonceDiscrepancy = useMemo(
    () =>
      signAccountOpState?.warnings.find((warning) => warning.id === 'bundler-nonce-discrepancy') ||
      signAccountOpState?.warnings.find((warning) => warning.id === 'bundler-failure'),
    [signAccountOpState?.warnings]
  )

  useEffect(() => {
    const isExternalQr =
      signAccountOpState?.accountOp.signingKeyType === 'qr' ||
      signAccountOpState?.accountOp.gasFeePayment?.paidByKeyType === 'qr'

    const hasActiveQrFlow = !!currentRequest || (!!signingStep && signingStep !== 'idle')

    if (isExternalQr && hasActiveQrFlow) {
      setShouldDisplayQrSigningModal(true)
    }
  }, [
    currentRequest,
    signingStep,
    signAccountOpState?.accountOp.signingKeyType,
    signAccountOpState?.accountOp.gasFeePayment?.paidByKeyType
  ])

  useEffect(() => {
    if (signAccountOpState?.gasFeeChangedConfirmationRequired) {
      openGasFeeUpdatedModal()
      playHaptic('warning')
    }
  }, [signAccountOpState?.gasFeeChangedConfirmationRequired, openGasFeeUpdatedModal])

  return {
    renderedButNotNecessarilyVisibleModal,
    isViewOnly,
    dismissWarning,
    acknowledgeWarning,
    onSignButtonClick,
    handleChangeSigningKey,
    handleChangeSigningKeyAndClose,
    warningToPromptBeforeSign,
    handleDismissLedgerConnectModal,
    isChooseSignerShown,
    setIsChooseSignerShown,
    slowPaymasterRequest,
    slowRequest,
    isSignLoading,
    hasEstimation,
    warningModalRef,
    gasFeeUpdatedModalRef,
    handleAcceptGasFeeUpdate,
    handleDismissGasFeeUpdate,
    signingKeyType,
    feePayerKeyType,
    handleChangeFeePayerKeyType,
    shouldDisplayLedgerConnectModal,
    network,
    notReadyToSignButAlsoNotDone,
    isSignDisabled,
    primaryButtonText,
    signButtonText,
    holdToSignButtonText,
    isExtremeGasFeeActive,
    bundlerNonceDiscrepancy,
    isChooseFeePayerKeyShown,
    setIsChooseFeePayerKeyShown,
    shouldHoldToProceed,
    isLinkingNewFeePayerToSafe,
    holdToProceedKey,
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
    showSafeSigners: shouldShowSafeSigners,
    safeSignatureAdded: safeSignatureAddedToCurrentOp,
    handleSafeSignatureAddedExitEnd,
    signingAuthSheetRef,
    cancelSigningAuth,
    signingAuthProps
  }
}

export default useSign
