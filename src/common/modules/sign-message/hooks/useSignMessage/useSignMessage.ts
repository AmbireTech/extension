import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Key } from '@ambire-common/interfaces/keystore'
import { SignMessageStatus } from '@ambire-common/interfaces/signMessage'
import { Message } from '@ambire-common/interfaces/userRequest'
import { isSmartAccount } from '@ambire-common/libs/account/account'
import { getDappIconFromUrl } from '@ambire-common/libs/dapps/helpers'
import { humanizeMessage } from '@ambire-common/libs/humanizer'
import { HumanizerWarning } from '@ambire-common/libs/humanizer/interfaces'
import { EIP_1271_NOT_SUPPORTED_BY, toPersonalSignHex } from '@ambire-common/libs/signMessage/utils'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import useController from '@common/hooks/useController'
import useControllersMiddleware from '@common/hooks/useControllersMiddleware'
import useDappInfo from '@common/hooks/useDappInfo/useDappInfo'
import useDappVerificationHoldButtonType from '@common/hooks/useDappVerificationHoldButtonType'
import useSigningAuth from '@common/hooks/useSigningAuth'
import useToast from '@common/hooks/useToast'
import useUnsupportedAccountKeys from '@common/hooks/useUnsupportedAccountKeys'
import useLedger from '@common/modules/hardware-wallets/hooks/useLedger'
import useOneKey from '@common/modules/hardware-wallets/hooks/useOneKey'
import useQrSigningFlow from '@common/modules/hardware-wallets/hooks/useQrSigningFlow'
import { playHaptic } from '@common/services/haptics'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

type Signer = { addr: Key['addr']; type: Key['type'] }
type RequestId = Message['fromRequestId'] | undefined

const toSigners = (addr?: Key['addr'], type?: Key['type']): Signer[] | undefined =>
  addr && type ? [{ addr, type }] : undefined

const selectAccount = (state: AllControllersMappingType['SelectedAccountController']) =>
  state.account
const selectNetworks = (state: AllControllersMappingType['NetworksController']) => state.networks
const selectAccountStates = (state: AllControllersMappingType['AccountsController']) =>
  state.accountStates

/**
 * Identifies a warning the user confirmed on a specific request, so that confirming it never
 * carries over to another request that has the same warning
 */
const getConfirmedWarningKey = (
  requestId: string | number | undefined,
  warning: HumanizerWarning
) => `${requestId}:${warning.code}`

/** The first warning of the request that has to be confirmed before signing and isn't yet */
const getWarningToConfirm = (
  warnings: HumanizerWarning[] | undefined,
  requestId: string | number | undefined,
  confirmedWarningKeys: string[]
) =>
  warnings?.find(
    (warning) =>
      warning.promptBefore?.includes('sign') &&
      !confirmedWarningKeys.includes(getConfirmedWarningKey(requestId, warning))
  )

const useSignMessage = () => {
  const { t } = useTranslation()
  const { state: signMessageState, dispatch: signMessageDispatch } =
    useController('SignMessageController')
  const signStatus = signMessageState.statuses.sign
  const [hasReachedBottom, setHasReachedBottom] = useState<boolean | null>(null)
  const { state: account } = useController('SelectedAccountController', selectAccount)
  const { state: networks } = useController('NetworksController', selectNetworks)
  const { state: accountStates } = useController('AccountsController', selectAccountStates)
  // Tracks which request hasReachedBottom currently reflects, so it can't carry over "already
  // read" from a previous message onto a new, unread one (would silently skip
  // isScrollToBottomForced below and hide the down arrow for content that's actually unread).
  const [hasReachedBottomRequestId, setHasReachedBottomRequestId] = useState<
    string | number | undefined
  >(undefined)
  const { dispatch } = useControllersMiddleware()
  const { isLedgerConnected } = useLedger()
  const { ensureOneKeyAccess } = useOneKey()
  const [isChooseSignerShown, setIsChooseSignerShown] = useState(false)
  const [shouldDisplayLedgerConnectModal, setShouldDisplayLedgerConnectModal] = useState(false)
  const [acknowledgedBannersKey, setAcknowledgedBannersKey] = useState<string | null>(null)
  const [confirmedWarningKeys, setConfirmedWarningKeys] = useState<string[]>([])
  const { ref: warningModalRef, open: openWarningModal, close: closeWarningModal } = useSheetRef()
  // The signing that waits for the warning to be confirmed, with the signers and the request Sign
  // was pressed for. Cleared once it continues, so that pressing Proceed again while the
  // confirmation closes doesn't continue the signing a second time
  const signPendingWarningRef = useRef<{
    signers: Signer[] | undefined
    approvedRequestId: RequestId
  } | null>(null)
  // The request Sign was pressed for while the user picks the key to sign with
  const approvedRequestIdPendingKeyRef = useRef<RequestId>(undefined)
  const {
    state: { currentUserRequest },
    dispatch: requestsDispatch
  } = useController('RequestsController')
  const {
    currentRequest,
    signingStep,
    moveToResponseScan,
    moveBack,
    submitSignatureResponse,
    signingCleanup
  } = useQrSigningFlow()
  const { addToast } = useToast()
  const {
    sheetRef: signingAuthSheetRef,
    requestSigningAuth,
    cancelSigningAuth,
    signingAuthProps
  } = useSigningAuth({
    requirement: signMessageState.signingAuthRequirement,
    requestId: signMessageState.messageToSign?.fromRequestId
  })

  const userRequest = useMemo(() => {
    if (
      currentUserRequest?.kind === 'message' ||
      currentUserRequest?.kind === 'typedMessage' ||
      currentUserRequest?.kind === 'siwe'
    )
      return currentUserRequest

    return undefined
  }, [currentUserRequest])

  // React-recommended "adjust state when a prop changes" pattern (setting state directly during
  // render, not in an effect) - resets synchronously in the same render the new request appears,
  // instead of one render late as an effect-based reset would.
  if (userRequest?.id !== hasReachedBottomRequestId) {
    setHasReachedBottomRequestId(userRequest?.id)
    setHasReachedBottom(null)
  }

  const { name, icon } = useDappInfo(userRequest)
  const { state: dappsState } = useController('DappsController')

  const dappUrl = useMemo(
    () => userRequest?.dappPromises[0]?.session?.origin || userRequest?.meta.dappUrl,
    [userRequest]
  )
  const resolvedIcon = useMemo(
    () => icon || getDappIconFromUrl(dappUrl || '', dappsState.dapps || []),
    [icon, dappUrl, dappsState.dapps]
  )

  const isSiwe = useMemo(() => {
    if (!userRequest) return false

    return userRequest.kind === 'siwe'
  }, [userRequest])

  const network = useMemo(
    () =>
      networks.find((n) => {
        return n.chainId === signMessageState.messageToSign?.chainId
      }),
    [networks, signMessageState.messageToSign?.chainId]
  )

  const accountState = useMemo(() => {
    if (!account || !network) return undefined
    return accountStates[account.addr]?.[network.chainId.toString()]
  }, [account, network, accountStates])

  const selectedAccountKeyStoreKeys = useMemo(
    () => accountState?.importedAccountKeys || [],
    [accountState]
  )

  const unsupportedAccountKeys = useUnsupportedAccountKeys(account, network?.chainId)
  // The only keys the account (a Safe too) has here were synced from a device that supports them
  const hasOnlyUnsupportedKeys =
    !selectedAccountKeyStoreKeys.length && !!unsupportedAccountKeys.length

  const isViewOnly = useMemo(
    () =>
      (!account?.safeCreation && selectedAccountKeyStoreKeys.length === 0) ||
      hasOnlyUnsupportedKeys,
    [account?.safeCreation, hasOnlyUnsupportedKeys, selectedAccountKeyStoreKeys.length]
  )
  const humanizedMessage = useMemo(() => {
    if (signMessageState.humanizedMessage) return signMessageState.humanizedMessage
    if (signMessageState.isHumanizing) return
    if (!signMessageState?.messageToSign) return
    return humanizeMessage(signMessageState.messageToSign)
  }, [
    signMessageState.humanizedMessage,
    signMessageState.isHumanizing,
    signMessageState?.messageToSign
  ])

  const humanizationHasBlockingWarnings = useMemo(
    () => !!humanizedMessage?.warnings?.some((w) => w.blocking),
    [humanizedMessage?.warnings]
  )

  // A warning that has to be confirmed before signing and isn't confirmed yet for this request
  const warningToConfirmBeforeSign = useMemo(
    () =>
      getWarningToConfirm(
        humanizedMessage?.warnings,
        signMessageState.messageToSign?.fromRequestId,
        confirmedWarningKeys
      ),
    [
      humanizedMessage?.warnings,
      confirmedWarningKeys,
      signMessageState.messageToSign?.fromRequestId
    ]
  )

  const visualizeHumanized = useMemo(
    () =>
      humanizedMessage?.fullVisualization &&
      network &&
      signMessageState.messageToSign?.content.kind,
    [network, humanizedMessage, signMessageState.messageToSign?.content?.kind]
  )

  const isScrollToBottomForced = useMemo(
    () => typeof hasReachedBottom === 'boolean' && !hasReachedBottom && !visualizeHumanized,
    [hasReachedBottom, visualizeHumanized]
  )

  useEffect(() => {
    const isAlreadyInit = signMessageState.messageToSign?.fromRequestId === userRequest?.id

    if (!userRequest || !userRequest || isAlreadyInit) return

    // Similarly to other wallets, attempt to normalize the input to a hex string,
    // because some dapps not always pass hex strings, but plain text or Uint8Array.
    if (userRequest.kind === 'message' || userRequest.kind === 'siwe')
      userRequest.meta.params.message = toPersonalSignHex(userRequest.meta.params.message)

    signMessageDispatch({
      type: 'method',
      params: {
        method: 'init',
        args: [
          {
            dapp: {
              // Safe messages co-signed from another device have no live dapp
              // session; fall back to the metadata recovered from the message
              // (icon is resolved from the dapp catalog by url, see resolvedIcon)
              name: name || userRequest.meta.dappName || '',
              icon: resolvedIcon,
              url: dappUrl,
              sessionId: userRequest.dappPromises[0]?.session?.sessionId
            },
            messageToSign: {
              fromRequestId: userRequest.id,
              content: {
                kind: userRequest.kind,
                ...(userRequest.meta.params as any)
              },
              accountAddr: userRequest.meta.accountAddr,
              chainId: userRequest.meta.chainId,
              signature: null
            },
            signed: userRequest.meta.signed,
            hash: userRequest.meta.hash,
            signatures: userRequest.meta.signatures
          }
        ]
      }
    })
  }, [
    signMessageDispatch,
    userRequest,
    signMessageState.messageToSign?.fromRequestId,
    name,
    resolvedIcon,
    dappUrl
  ])

  useEffect(() => {
    return () => {
      signMessageDispatch({ type: 'method', params: { method: 'reset', args: [] } })
    }
  }, [signMessageDispatch])

  const handleReject = useCallback(() => {
    if (!userRequest) return

    requestsDispatch({
      type: 'method',
      params: {
        method: 'rejectUserRequests',
        args: [t('User rejected the request.'), [userRequest.id]]
      }
    })
  }, [userRequest, t, requestsDispatch])

  // Lets the signing authentication prompt resume the very call it interrupted, without
  // handleSign having to depend on itself
  const handleSignRef = useRef<
    | ((
        signers: Signer[] | undefined,
        justConfirmedWarningKeys: string[] | undefined,
        approvedRequestId: RequestId
      ) => void)
    | null
  >(null)

  const warnAboutReplacedMessage = useCallback(() => {
    addToast(
      t('The message changed after you reviewed it. Please review the new message and try again.'),
      { type: 'warning' }
    )
  }, [addToast, t])

  const handleSign = useCallback(
    (
      signers?: Signer[],
      justConfirmedWarningKeys?: string[],
      // The request Sign was pressed for. Signing can wait for the user in between, and an app
      // can replace the message meanwhile, so only this one is ever approved
      approvedRequestId: RequestId = signMessageState.messageToSign?.fromRequestId
    ) => {
      const requestIdOnScreen = signMessageState.messageToSign?.fromRequestId
      // No message on screen to approve
      if (requestIdOnScreen === undefined) return
      if (approvedRequestId !== requestIdOnScreen) {
        warnAboutReplacedMessage()
        return
      }

      // A warning that has to be confirmed comes before everything else, even choosing the key.
      // `justConfirmedWarningKeys` is passed only right after confirming one, while the state
      // that records it hasn't updated yet, so that only the confirmed ones are skipped
      const warningToConfirm = justConfirmedWarningKeys
        ? getWarningToConfirm(
            humanizedMessage?.warnings,
            approvedRequestId,
            justConfirmedWarningKeys
          )
        : warningToConfirmBeforeSign
      if (warningToConfirm) {
        signPendingWarningRef.current = { signers, approvedRequestId }
        openWarningModal()
        playHaptic('warning')
        return
      }

      // Has more than one key, should first choose the key to sign with
      const hasChosenSigningKey = signers && signers.length
      if (!hasChosenSigningKey) {
        approvedRequestIdPendingKeyRef.current = approvedRequestId
        return setIsChooseSignerShown(true)
      }

      const chosenSigners = signers && signers.length ? signers : signMessageState.signers || []
      if (!chosenSigners.length) {
        addToast(
          t(
            'No signing key available to sign the message. Please reject the request and try again.'
          ),
          { type: 'error' }
        )
        return
      }

      // A first time dapp has to be confirmed with the password or biometrics, but only when the
      // keystore holds the key - a hardware wallet confirms on the device
      const isSigningWithInternalKey = chosenSigners.some(({ type }) => type === 'internal')
      if (
        isSigningWithInternalKey &&
        requestSigningAuth(() => handleSignRef.current?.(signers, undefined, approvedRequestId))
      )
        return

      const isLedgerKeyChosen = chosenSigners.find((s) => s.type === 'ledger')
      if (isLedgerKeyChosen && !isLedgerConnected) {
        setShouldDisplayLedgerConnectModal(true)
        return
      }

      const signWithChosenSigners = () => {
        playHaptic('commit')
        // The controller refuses it too if the message changes before this reaches it
        dispatch({
          type: 'MAIN_CONTROLLER_HANDLE_SIGN_MESSAGE',
          params: { fromRequestId: approvedRequestId, signers: chosenSigners }
        })
      }

      const isOneKeyKeyChosen = chosenSigners.some((s) => s.type === 'onekey')
      if (!isOneKeyKeyChosen) {
        signWithChosenSigners()
        return
      }

      // When the OneKey is unplugged or the browser no longer lets Ambire use it, this opens
      // the tab the browser asks for access to a device from, instead of signing
      //
      // ensureOneKeyAccess() catches every error itself and always resolves
      void ensureOneKeyAccess().then((hasOneKeyAccess) => {
        if (hasOneKeyAccess) signWithChosenSigners()
      })
    },
    [
      isLedgerConnected,
      ensureOneKeyAccess,
      dispatch,
      addToast,
      t,
      signMessageState.signers,
      requestSigningAuth,
      warningToConfirmBeforeSign,
      openWarningModal,
      humanizedMessage?.warnings,
      signMessageState.messageToSign?.fromRequestId,
      warnAboutReplacedMessage
    ]
  )

  useEffect(() => {
    handleSignRef.current = handleSign
  }, [handleSign])

  const dismissWarning = useCallback(() => {
    signPendingWarningRef.current = null
    closeWarningModal()
  }, [closeWarningModal])

  const confirmWarning = useCallback(() => {
    const pendingSign = signPendingWarningRef.current
    if (!warningToConfirmBeforeSign || !pendingSign) return

    const requestId = signMessageState.messageToSign?.fromRequestId
    // An app replaced the message while its warning was open. Confirming it would count for the
    // new message, which the user hasn't seen
    if (pendingSign.approvedRequestId !== requestId) {
      dismissWarning()
      warnAboutReplacedMessage()
      return
    }

    const nextConfirmedWarningKeys = [
      ...confirmedWarningKeys,
      getConfirmedWarningKey(requestId, warningToConfirmBeforeSign)
    ]
    setConfirmedWarningKeys(nextConfirmedWarningKeys)

    // Another warning has to be confirmed too. The open confirmation shows it next, once the
    // state that records this one updates
    if (getWarningToConfirm(humanizedMessage?.warnings, requestId, nextConfirmedWarningKeys)) {
      playHaptic('warning')
      return
    }

    signPendingWarningRef.current = null
    closeWarningModal()
    playHaptic('commit')
    // Continues the signing the warning stopped, with the signers and the request Sign was
    // pressed for
    handleSign(pendingSign.signers, nextConfirmedWarningKeys, pendingSign.approvedRequestId)
  }, [
    warningToConfirmBeforeSign,
    confirmedWarningKeys,
    humanizedMessage?.warnings,
    signMessageState.messageToSign?.fromRequestId,
    closeWarningModal,
    dismissWarning,
    warnAboutReplacedMessage,
    handleSign
  ])

  const cancelQrSigningFlow = useCallback(() => {
    signingCleanup()

    signMessageDispatch({
      type: 'method',
      params: {
        method: 'cancelSignReq',
        args: []
      }
    })
  }, [signingCleanup, signMessageDispatch])

  const handleQrSigningFlowOnBackPressed = useCallback(() => {
    if (signingStep === 'show-request') {
      cancelQrSigningFlow()
      return
    }

    moveBack()
  }, [signingStep, cancelQrSigningFlow, moveBack])

  const handleQrSigningFlowOnRejectPressed = useCallback(() => {
    cancelQrSigningFlow()
  }, [cancelQrSigningFlow])

  const setSigner = useCallback(
    (chosenSigningKeyAddr?: Key['addr'], chosenSigningKeyType?: Key['type']) => {
      handleSign(toSigners(chosenSigningKeyAddr, chosenSigningKeyType))
    },
    [handleSign]
  )

  // Continues the signing that waited for the key to be picked, for the request Sign was
  // pressed for
  const chooseSigningKey = useCallback(
    (chosenSigningKeyAddr?: Key['addr'], chosenSigningKeyType?: Key['type']) => {
      handleSign(
        toSigners(chosenSigningKeyAddr, chosenSigningKeyType),
        undefined,
        approvedRequestIdPendingKeyRef.current
      )
    },
    [handleSign]
  )

  const signWithDefaultSignerIfPossible = useCallback(() => {
    if (!account?.safeCreation && selectedAccountKeyStoreKeys.length > 1) {
      // A private key signs on its own in one click, so the user is not asked to pick another key
      const internalKey = selectedAccountKeyStoreKeys.find((key) => key.type === 'internal')
      if (internalKey) {
        setSigner(internalKey.addr, internalKey.type)
        return
      }

      handleSign()
      return
    }

    const key = selectedAccountKeyStoreKeys?.[0]
    if (!key) return

    setSigner(key.addr, key.type)
  }, [selectedAccountKeyStoreKeys, setSigner, account?.safeCreation, handleSign])

  // What the sign button says while the message can't be signed yet
  const notReadyButtonText = useMemo(() => {
    if (signMessageState.isHumanizing) return t('Preparing...')
    if (isScrollToBottomForced) return t('Read the message')

    return null
  }, [isScrollToBottomForced, signMessageState.isHumanizing, t])

  const resolveButtonText = useMemo(() => {
    if (signMessageState.status === SignMessageStatus.Partial) return t('Close')
    if (notReadyButtonText) return notReadyButtonText
    if (isSiwe) return t('Sign in')

    if (signStatus === 'LOADING') return t('Signing...')

    return t('Sign')
  }, [isSiwe, notReadyButtonText, signStatus, signMessageState.status, t])

  const holdToProceedButtonText = useMemo(() => {
    if (notReadyButtonText) return notReadyButtonText
    if (isSiwe) return t('Hold to sign in')

    return t('Hold to sign')
  }, [isSiwe, notReadyButtonText, t])

  const holdToProceedCompleteText = useMemo(() => {
    if (signStatus === 'LOADING') return t('Signing...')
    if (signMessageState.status === SignMessageStatus.Partial) return t('Close')
    if (isSiwe) return t('Sign in')

    return t('Sign')
  }, [signStatus, signMessageState.status, isSiwe, t])

  const handleDismissLedgerConnectModal = useCallback(() => {
    setShouldDisplayLedgerConnectModal(false)
  }, [])

  const shouldDisplayEIP1271Warning = useMemo(() => {
    const dappOrigin = userRequest?.dappPromises[0]?.session?.origin

    if (!dappOrigin || !isSmartAccount(account)) return false

    return EIP_1271_NOT_SUPPORTED_BY.some((origin) => dappOrigin.includes(origin))
  }, [account, userRequest?.dappPromises])

  const hasSafetyBanners = !!signMessageState.banners?.length
  const holdToProceedButtonType = useDappVerificationHoldButtonType(signMessageState.banners)
  // Includes the request, so that a hold never carries over to another one with the same banners
  const currentBannersKey = useMemo(
    () =>
      `${signMessageState.messageToSign?.fromRequestId}:${JSON.stringify(signMessageState.banners)}`,
    [signMessageState.messageToSign?.fromRequestId, signMessageState.banners]
  )
  // Once a Safe is held for, its owners sign one by one without another hold
  const shouldHoldToProceedWithSafe =
    hasSafetyBanners && acknowledgedBannersKey !== currentBannersKey
  const acknowledgeBanners = useCallback(
    () => setAcknowledgedBannersKey(currentBannersKey),
    [currentBannersKey]
  )

  const view = useMemo(() => {
    // Happens when switching between requests
    const isReinitializingAfterSwitch =
      userRequest?.kind &&
      signMessageState.messageToSign &&
      userRequest.kind !== signMessageState.messageToSign.content.kind

    if (isReinitializingAfterSwitch) return 'reinitializing'

    if (isSiwe) return 'siwe'

    return 'sign-message'
  }, [isSiwe, signMessageState.messageToSign, userRequest?.kind])

  const threshold = useMemo(() => {
    return accountState?.threshold || 0
  }, [accountState])

  const isSafeNotDeployed = useMemo(() => {
    if (!account?.safeCreation) return false
    return !accountState?.isDeployed
  }, [account?.safeCreation, accountState?.isDeployed])

  const isResolveActionDisabled =
    signStatus === 'LOADING' ||
    signMessageState.isHumanizing ||
    isScrollToBottomForced ||
    humanizationHasBlockingWarnings ||
    isSafeNotDeployed ||
    // A Safe without usable keys can still show its owners, none of which can sign
    (isViewOnly && !account?.safeCreation)

  const isLoading = !signMessageState.isInitialized || !account || !userRequest

  return {
    t,
    signMessageState,
    signStatus,
    hasReachedBottom,
    setHasReachedBottom,
    account,
    selectedAccountKeyStoreKeys,
    isViewOnly,
    hasOnlyUnsupportedKeys,
    humanizedMessage,
    isHumanizing: signMessageState.isHumanizing,
    humanizationHasBlockingWarnings,
    visualizeHumanized,
    isScrollToBottomForced,
    userRequest,
    name,
    icon,
    isSiwe,
    network,
    accountState,
    isLedgerConnected,
    isChooseSignerShown,
    setIsChooseSignerShown,
    shouldDisplayLedgerConnectModal,
    setShouldDisplayLedgerConnectModal,
    currentRequest,
    signingStep,
    moveToResponseScan,
    moveBack,
    submitSignatureResponse,
    signingCleanup,
    handleReject,
    handleSign,
    warningToConfirmBeforeSign,
    warningModalRef,
    confirmWarning,
    dismissWarning,
    cancelQrSigningFlow,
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
    isLoading,
    notReadyButtonText,
    holdToProceedButtonText,
    holdToProceedCompleteText,
    hasSafetyBanners,
    holdToProceedButtonType,
    currentBannersKey,
    shouldHoldToProceedWithSafe,
    acknowledgeBanners,
    isResolveActionDisabled,
    signingAuthSheetRef,
    cancelSigningAuth,
    signingAuthProps
  }
}

export default useSignMessage
