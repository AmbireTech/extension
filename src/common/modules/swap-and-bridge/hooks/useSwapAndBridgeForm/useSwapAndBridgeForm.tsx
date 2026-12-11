import { getAddress } from 'ethers'
import { nanoid } from 'nanoid'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'

import { SwapAmountWarning } from '@ambire-common/consts/safeguards/swapAmountWarnings'
import { SwapAndBridgeActiveRoute } from '@ambire-common/interfaces/swapAndBridge'
import { CallsUserRequest } from '@ambire-common/interfaces/userRequest'
import { SwapAndBridgeFormStatus } from '@ambire-common/libs/swapAndBridge/constants'
import {
  calculateAmountWarnings,
  getIsTokenEligibleForSwapAndBridge
} from '@ambire-common/libs/swapAndBridge/swapAndBridge'
import { getCallsCount } from '@ambire-common/utils/userRequest'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import useGetTokenSelectProps from '@common/hooks/useGetTokenSelectProps'
import useNavigation from '@common/hooks/useNavigation'
import useNetworks from '@common/hooks/useNetworks'
import useSyncedState from '@common/hooks/useSyncedState'
import { ROUTES } from '@common/modules/router/constants/common'
import { playHaptic } from '@common/services/haptics'
import { getTokenId } from '@common/utils/token'
import { getUiType } from '@common/utils/uiType'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

type SessionId = ReturnType<typeof nanoid>

const { isPopup, isRequestWindow, isSidePanel } = getUiType()

const selectAccount = (state: AllControllersMappingType['SelectedAccountController']) =>
  state.account
const selectIsPortfolioReadyToVisualize = (
  state: AllControllersMappingType['SelectedAccountController']
) => state.portfolio.isReadyToVisualize
const selectPortfolioTokens = (state: AllControllersMappingType['SelectedAccountController']) =>
  state.portfolio.tokens

const selectVisibleUserRequests = (state: AllControllersMappingType['RequestsController']) =>
  state.visibleUserRequests

const useSwapAndBridgeForm = () => {
  const { t } = useTranslation()
  const {
    fromAmount,
    fromChainId,
    fromSelectedToken,
    fromAmountFieldMode,
    portfolioTokenList,
    isTokenListLoading,
    quote,
    fromAmountInFiat,
    activeRoutes,
    signAccountOpController,
    fromAmountUpdateCounter,
    formStatus,
    supportedChainIds,
    updateQuoteStatus,
    sessionIds,
    toSelectedToken,
    swapProviders,
    disabledSwapProviderIds
  } = useController('SwapAndBridgeController').state
  const { dispatch: swapAndBridgeDispatch } = useController('SwapAndBridgeController')
  const { dispatch: requestsDispatch, state: requestsState } = useController('RequestsController')
  const { userRequests } = requestsState
  const { state: account } = useController('SelectedAccountController', selectAccount)
  const { state: isPortfolioReadyToVisualize } = useController(
    'SelectedAccountController',
    selectIsPortfolioReadyToVisualize
  )
  const { state: portfolioTokens } = useController(
    'SelectedAccountController',
    selectPortfolioTokens
  )
  const controllerAmountFieldValue = fromAmountFieldMode === 'token' ? fromAmount : fromAmountInFiat
  const [fromAmountValue, setFromAmountValue] = useSyncedState<string>({
    backgroundState: controllerAmountFieldValue,
    updateBackgroundState: (newAmount) => {
      swapAndBridgeDispatch({
        type: 'method',
        params: {
          method: 'updateForm',
          args: [{ fromAmount: newAmount }, undefined]
        }
      })
    },
    forceUpdateOnChangeList: [fromAmountUpdateCounter, fromAmountFieldMode]
  })

  const isLocalStateOutOfSync = controllerAmountFieldValue !== fromAmountValue
  const [activeRoute, setActiveRoute] = useState<SwapAndBridgeActiveRoute | undefined>(undefined)
  const [showAddedToBatch, setShowAddedToBatch] = useState(false)
  const [latestBatchedNetwork, setLatestBatchedNetwork] = useState<bigint | undefined>()
  const [isOneClickModeDuringPriceImpact, setIsOneClickModeDuringPriceImpact] =
    useState<boolean>(false)
  const [frozenPriceImpactWarning, setFrozenPriceImpactWarning] =
    useState<SwapAmountWarning | null>(null)
  const networks = useNetworks({
    acc: account,
    additionalCheck: {
      chainIds: supportedChainIds,
      reason: t(
        disabledSwapProviderIds.length
          ? 'Network is not supported by the enabled service providers. Enable more providers for wider support'
          : 'Network is not supported by our service provider.'
      )
    }
  })
  const currentRoute = useLocation()
  const { setSearchParams, navigate } = useNavigation()
  const { ref: routesModalRef, open: openRoutesModal, close: closeRoutesModal } = useSheetRef()
  const {
    ref: estimationModalRef,
    open: openEstimationModal,
    close: closeEstimationModal
  } = useSheetRef()
  const {
    ref: priceImpactModalRef,
    open: openPriceImpactModal,
    close: closePriceImpactModal
  } = useSheetRef()
  const {
    ref: providerSettingsModalRef,
    open: openProviderSettingsModal,
    close: closeProviderSettingsModal
  } = useSheetRef()

  const closePriceImpactModalWrapped = useCallback(() => {
    setFrozenPriceImpactWarning(null)
    closePriceImpactModal()
  }, [closePriceImpactModal])

  const { state: visibleUserRequests } = useController(
    'RequestsController',
    selectVisibleUserRequests
  )
  const sessionIdsRequestedToBeInit = useRef<SessionId[]>([])
  const sessionId = useMemo(() => {
    if (isPopup) return 'popup'
    if (isRequestWindow) return 'request-window'
    if (isSidePanel) return 'side-panel'

    return nanoid()
  }, []) // purposely, so it is unique per hook lifetime

  const isBridge = useMemo(() => {
    if (!fromSelectedToken || !toSelectedToken) return false
    return fromSelectedToken.chainId !== BigInt(toSelectedToken.chainId)
  }, [fromSelectedToken, toSelectedToken])

  const areAllProvidersDisabled = useMemo(
    () =>
      swapProviders.length > 0 &&
      swapProviders.every(({ id }) => disabledSwapProviderIds.includes(id)),
    [disabledSwapProviderIds, swapProviders]
  )

  const networkUserRequests = useMemo(() => {
    if (!fromSelectedToken || !account || !userRequests.length) return []
    return userRequests.filter(
      (r) =>
        r.kind === 'calls' &&
        r.meta.accountAddr === account.addr &&
        r.meta.chainId === fromSelectedToken.chainId &&
        !r.signAccountOp.accountOp.signature
    )
  }, [fromSelectedToken, userRequests, account])

  const batchNetworkUserRequestsCount = useMemo(() => {
    if (!latestBatchedNetwork || !account || !userRequests.length) return 0

    const reqs = userRequests.filter(
      (r) =>
        r.kind === 'calls' &&
        r.meta.accountAddr === account.addr &&
        r.meta.chainId === latestBatchedNetwork &&
        !r.signAccountOp.accountOp.signature
    )

    return getCallsCount(reqs)
  }, [latestBatchedNetwork, userRequests, account])

  useEffect(() => {
    const hasSwapAndBridgeAction = visibleUserRequests.some((req) => req.kind === 'swapAndBridge')

    // Cleanup sessions
    if (hasSwapAndBridgeAction) {
      // If there is an open swap and bridge window
      // 1. Focus it if there is a signAccountOp controller
      // 2. Close it if there isn't as that means the screen is displaying
      // the progress of the operation
      if (isPopup) {
        if (signAccountOpController) {
          window.close()
          requestsDispatch({
            type: 'method',
            params: {
              method: 'focusRequestWindow',
              args: []
            }
          })
          return
        }

        if (!account) return

        requestsDispatch({
          type: 'method',
          params: {
            method: 'removeUserRequests',
            args: [[`${account.addr}-swap-and-bridge-sign`]]
          }
        })
        navigate(ROUTES.dashboard)

        return
      }
      // Forcefully unload the popup session after the request window session is added.
      // Otherwise when the user is done with the operation
      // and closes the window the popup session will remain open and the swap and bridge
      // screen will open on load
      if (isRequestWindow && sessionIds.includes('popup') && sessionIds.includes(sessionId)) {
        swapAndBridgeDispatch({
          type: 'method',
          params: {
            method: 'unloadScreen',
            args: ['popup', true]
          }
        })
      }
    }

    // Init each session only once after the cleanup
    if (sessionIdsRequestedToBeInit.current.includes(sessionId)) return

    if (!isPortfolioReadyToVisualize) return

    const routeState = currentRoute.state as
      | {
          preselectedFromToken?: { address: string; chainId: bigint }
          preselectedToToken?: { address: string; chainId: bigint }
          fromAmount?: string
          activeRouteIdToDelete?: string
        }
      | undefined

    const tokenToSelectOnInit = portfolioTokens.find(
      (t) =>
        t.address === routeState?.preselectedFromToken?.address &&
        t.chainId === routeState?.preselectedFromToken?.chainId &&
        getIsTokenEligibleForSwapAndBridge(t)
    )

    swapAndBridgeDispatch({
      type: 'method',
      params: {
        method: 'initForm',
        args: [
          sessionId,
          {
            preselectedFromToken: tokenToSelectOnInit,
            preselectedToToken: routeState?.preselectedToToken,
            fromAmount: routeState?.fromAmount,
            activeRouteIdToDelete: routeState?.activeRouteIdToDelete
          }
        ]
      }
    })
    sessionIdsRequestedToBeInit.current.push(sessionId)
    setSearchParams((prev: any) => {
      prev.set('sessionId', sessionId)
      return prev
    })
  }, [
    account,
    currentRoute.state,
    navigate,
    isPortfolioReadyToVisualize,
    portfolioTokens,
    requestsDispatch,
    sessionId,
    sessionIds,
    setSearchParams,
    signAccountOpController,
    swapAndBridgeDispatch,
    visibleUserRequests
  ])

  // remove session - this will be triggered only
  // when navigation to another screen internally in the extension
  // the session removal when the window is forcefully closed is handled
  // in the port.onDisconnect callback in the background
  useEffect(() => {
    return () => {
      swapAndBridgeDispatch({
        type: 'method',
        params: { method: 'unloadScreen', args: [sessionId, undefined] }
      })
    }
  }, [swapAndBridgeDispatch, sessionId])

  const {
    options: fromTokenOptions,
    value: fromTokenValue,
    amountSelectDisabled: fromTokenAmountSelectDisabled
  } = useGetTokenSelectProps({
    tokens: portfolioTokenList,
    token: fromSelectedToken ? getTokenId(fromSelectedToken) : '',
    isLoading: isTokenListLoading,
    networks
  })

  const highPriceImpactOrSlippageWarning: SwapAmountWarning | null = useMemo(() => {
    if (updateQuoteStatus === 'LOADING') return null

    if (formStatus !== SwapAndBridgeFormStatus.ReadyToSubmit) return null

    if (!quote || !fromSelectedToken?.decimals) return null

    return calculateAmountWarnings(
      quote.selectedRoute,
      fromAmountInFiat,
      fromAmount,
      fromSelectedToken.decimals
    )
  }, [
    quote,
    formStatus,
    fromAmount,
    fromAmountInFiat,
    fromSelectedToken?.decimals,
    updateQuoteStatus
  ])

  const openEstimationModalAndDispatch = useCallback(() => {
    swapAndBridgeDispatch({
      type: 'method',
      params: {
        method: 'setUserProceeded',
        args: [true]
      }
    })
    openEstimationModal()
  }, [openEstimationModal, swapAndBridgeDispatch])

  const acknowledgeHighPriceImpact = useCallback(() => {
    closePriceImpactModalWrapped()

    if (isOneClickModeDuringPriceImpact) {
      if (!!account?.safeCreation || networkUserRequests.length > 0) {
        requestsDispatch({
          type: 'method',
          params: {
            method: 'build',
            args: [
              {
                type: 'swapAndBridgeRequest',
                params: {
                  openActionWindow: true,
                  quote: !!account?.safeCreation && quote ? { ...quote } : undefined
                }
              }
            ]
          }
        })
        if (isPopup) window.close()
      } else {
        openEstimationModalAndDispatch()
      }
    } else {
      requestsDispatch({
        type: 'method',
        params: {
          method: 'build',
          args: [
            {
              type: 'swapAndBridgeRequest',
              params: {
                openActionWindow: false
              }
            }
          ]
        }
      })
      setShowAddedToBatch(true)
      setLatestBatchedNetwork(fromSelectedToken?.chainId)
    }
  }, [
    account?.safeCreation,
    closePriceImpactModalWrapped,
    fromSelectedToken?.chainId,
    isOneClickModeDuringPriceImpact,
    networkUserRequests.length,
    openEstimationModalAndDispatch,
    quote,
    requestsDispatch
  ])

  const handleSubmitForm = useCallback(
    (isOneClickMode: boolean) => {
      setIsOneClickModeDuringPriceImpact(isOneClickMode)

      if (highPriceImpactOrSlippageWarning) {
        setFrozenPriceImpactWarning(highPriceImpactOrSlippageWarning)
        openPriceImpactModal()
        playHaptic('warning')
        return
      }

      if (!quote || !quote.selectedRoute) return

      // open the estimation modal on one click method;
      // build/add a swap user request on batch
      if (isOneClickMode) {
        if (!!account?.safeCreation || networkUserRequests.length > 0) {
          requestsDispatch({
            type: 'method',
            params: {
              method: 'build',
              args: [
                {
                  type: 'swapAndBridgeRequest',
                  params: {
                    openActionWindow: true,
                    quote: !!account?.safeCreation && quote ? { ...quote } : undefined
                  }
                }
              ]
            }
          })
          if (isPopup) window.close()
        } else {
          openEstimationModalAndDispatch()
        }
      } else {
        requestsDispatch({
          type: 'method',
          params: {
            method: 'build',
            args: [
              {
                type: 'swapAndBridgeRequest',
                params: {
                  openActionWindow: false
                }
              }
            ]
          }
        })
        setShowAddedToBatch(true)
        setLatestBatchedNetwork(fromSelectedToken?.chainId)
      }
    },
    [
      account?.safeCreation,
      fromSelectedToken?.chainId,
      highPriceImpactOrSlippageWarning,
      networkUserRequests.length,
      openEstimationModalAndDispatch,
      openPriceImpactModal,
      quote,
      requestsDispatch
    ]
  )

  // Resets the proceeded state without closing the sheet, so the sheet can call it once it closed
  const handleEstimationModalClosed = useCallback(() => {
    // Destroy the existing signAccountOp if the form was cleared
    // Example: The user clicks on sign and is using a hardware wallet
    // The form is cleared and the user decides to reject the txn.
    // The signAccountOp must be destroyed
    if (formStatus === SwapAndBridgeFormStatus.Empty) {
      swapAndBridgeDispatch({
        type: 'method',
        params: {
          method: 'destroySignAccountOp',
          args: []
        }
      })
    } else {
      swapAndBridgeDispatch({
        type: 'method',
        params: {
          method: 'setUserProceeded',
          args: [false]
        }
      })
    }
  }, [swapAndBridgeDispatch, formStatus])

  const closeEstimationModalWrapped = useCallback(() => {
    handleEstimationModalClosed()
    closeEstimationModal()
  }, [closeEstimationModal, handleEstimationModalClosed])
  const selectedAccActiveRoutes = useMemo(() => {
    return (
      (activeRoutes || [])
        .filter((r) => r.route && getAddress(r.route.userAddress) === account?.addr)
        .reverse() || []
    )
  }, [activeRoutes, account])

  const displayedView: 'estimate' | 'batch' | 'track' = useMemo(() => {
    if (showAddedToBatch) return 'batch'

    if (activeRoute) return 'track'

    return 'estimate'
  }, [activeRoute, showAddedToBatch])

  useEffect(() => {
    if (!account) return
    if (
      signAccountOpController?.broadcastStatus === 'SUCCESS' &&
      selectedAccActiveRoutes.length &&
      !activeRoute
    ) {
      const route = selectedAccActiveRoutes.find(
        (r) => r.activeRouteId === signAccountOpController?.accountOp.meta?.swapTxn?.activeRouteId
      )

      if (!route && isRequestWindow) {
        requestsDispatch({
          type: 'method',
          params: {
            method: 'removeUserRequests',
            args: [[`${account.addr}-swap-and-bridge-sign`]]
          }
        })
        return
      }

      setActiveRoute(route)
    }
  }, [
    selectedAccActiveRoutes,
    signAccountOpController?.broadcastStatus,
    signAccountOpController?.accountOp.meta?.swapTxn?.activeRouteId,
    requestsDispatch,
    activeRoute,
    account
  ])

  useEffect(() => {
    if (!signAccountOpController) {
      closeEstimationModalWrapped()
    }
  }, [closeEstimationModalWrapped, signAccountOpController])

  const shouldDisableAddToBatch = useMemo(() => {
    if (!account || !userRequests.length || !fromChainId) return false

    const signAccountOpRequest = userRequests.find(
      (r) =>
        r.kind === 'calls' &&
        r.meta.accountAddr === account.addr &&
        r.meta.chainId.toString() === fromChainId.toString()
    ) as CallsUserRequest | undefined
    return !!signAccountOpRequest?.signAccountOp.isSignAndBroadcastInProgress
  }, [account, fromChainId, userRequests])

  return {
    sessionId,
    fromAmountValue,
    onFromAmountChange: setFromAmountValue,
    fromTokenAmountSelectDisabled,
    fromTokenOptions,
    fromTokenValue,
    closeEstimationModalWrapped,
    handleEstimationModalClosed,
    handleSubmitForm,
    highPriceImpactOrSlippageWarning,
    frozenPriceImpactWarning,
    priceImpactModalRef,
    closePriceImpactModal: closePriceImpactModalWrapped,
    acknowledgeHighPriceImpact,
    providerSettingsModalRef,
    openProviderSettingsModal,
    closeProviderSettingsModal,
    selectedAccActiveRoutes,
    routesModalRef,
    displayedView,
    activeRoute,
    setActiveRoute,
    openRoutesModal,
    closeRoutesModal,
    estimationModalRef,
    isBridge,
    setShowAddedToBatch,
    latestBatchedNetwork,
    batchNetworkUserRequestsCount,
    networkUserRequests,
    isLocalStateOutOfSync,
    shouldDisableAddToBatch,
    areAllProvidersDisabled
  }
}

export default useSwapAndBridgeForm
