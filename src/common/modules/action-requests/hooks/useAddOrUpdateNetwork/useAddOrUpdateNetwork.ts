import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { AddNetworkRequestParams, Network, NetworkFeature } from '@ambire-common/interfaces/network'
import { UserRequest } from '@ambire-common/interfaces/userRequest'
import {
  getFeatures,
  getLoadingFeatures,
  isNetworkInfoPending
} from '@ambire-common/libs/networks/networks'
import useController from '@common/hooks/useController'
import useCurrentRequestDappSafety from '@common/modules/action-requests/hooks/useCurrentRequestDappSafety'
import validateRequestParams from '@common/modules/action-requests/utils/validateRequestParams'
import { selectIsTokenPricesEnabled } from '@common/selectors/featureFlags'

// Initial state
const NETWORK_INFO_PENDING_FEATURES: NetworkFeature[] = getLoadingFeatures()

const useAddOrUpdateNetwork = () => {
  const { t } = useTranslation()
  const {
    state: { currentUserRequest },
    dispatch: requestsDispatch
  } = useController('RequestsController')
  const {
    state: { statuses, networkToAddOrUpdate, disabledNetworks, networks },
    dispatch: networksDispatch
  } = useController('NetworksController')
  const { state: isTokenPricesEnabled } = useController(
    'FeatureFlagsController',
    selectIsTokenPricesEnabled
  )

  const [rpcUrlIndex, setRpcUrlIndex] = useState<number>(0)
  const [existingNetwork, setExistingNetwork] = useState<Network | null | undefined>(undefined)
  // The screens render from this flag (button label, disabled state, invalid params alert), so it
  // has to be state - a ref wouldn't re-render them
  const [isActionButtonPressed, setIsActionButtonPressed] = useState(false)
  const [isCloseButtonPressed, setIsCloseButtonPressed] = useState(false)
  // Checking the app's RPC contacts the app's server, so it's checked only once the user asks
  const [isRpcCheckRequested, setIsRpcCheckRequested] = useState(false)
  // The RPC this screen last asked the controller to check, as `chainId:rpcUrl`. Cleared when the
  // user asks for a check, so that it checks the RPC again instead of reusing what's left over
  const requestedRpcCheckRef = useRef<string | undefined>(undefined)
  const [successStateText, setSuccessStateText] = useState<string>(
    t('already added to your wallet.')
  )

  const userRequest = useMemo(() => {
    if (!currentUserRequest) return undefined
    if (currentUserRequest.kind !== 'walletAddEthereumChain') return undefined

    return currentUserRequest
  }, [currentUserRequest])

  // The screen stays mounted when the next request is of the same kind, so what belongs to one
  // request is reset when another one takes its place
  const [stateRequestId, setStateRequestId] = useState<UserRequest['id'] | undefined>(
    userRequest?.id
  )

  // Set during render, not in an effect, so React re-renders before painting and the previous
  // request's state is never shown
  if (userRequest?.id !== stateRequestId) {
    setStateRequestId(userRequest?.id)
    setRpcUrlIndex(0)
    setExistingNetwork(undefined)
    setIsActionButtonPressed(false)
    setIsCloseButtonPressed(false)
    setIsRpcCheckRequested(false)
    setSuccessStateText(t('already added to your wallet.'))
  }

  const requestData = useMemo(() => userRequest?.meta?.params?.[0], [userRequest])

  const requestKind = useMemo(() => userRequest?.kind, [userRequest?.kind])

  const areParamsValid = useMemo(
    () => validateRequestParams(requestKind, requestData),
    [requestData, requestKind]
  )

  const networkAlreadyAdded = useMemo(
    () =>
      networks.find(
        (network) => requestData?.chainId && network.chainId === BigInt(requestData.chainId)
      ) || null,
    [networks, requestData?.chainId]
  )

  // existingNetwork must be set in a useEffect and can't be a useMemo. That is because we must
  // set its value only once per request and never change it. Otherwise the screen rerenders when
  // a network is added/enabled with the wrong state.
  useEffect(() => {
    if (existingNetwork || existingNetwork === null || !requestData?.chainId) return
    const matchingNetwork =
      disabledNetworks.find((network) => network.chainId === BigInt(requestData.chainId)) || null

    setExistingNetwork(matchingNetwork)
  }, [disabledNetworks, existingNetwork, requestData?.chainId])

  const rpcUrls: string[] = useMemo(() => {
    if (existingNetwork) return existingNetwork.rpcUrls
    if (!requestData || !requestData?.rpcUrls) return []

    return requestData.rpcUrls.filter((url: string) => !!url && url.startsWith('http'))
  }, [requestData, existingNetwork])

  const networkDetails: AddNetworkRequestParams | undefined = useMemo(() => {
    if (!areParamsValid || !requestData) return undefined

    if (!requestData.rpcUrls) return
    if (existingNetwork) {
      return {
        ...existingNetwork,
        iconUrls: existingNetwork.iconUrls || requestData.iconUrls || []
      }
    }

    const name = requestData.chainName
    const nativeAssetSymbol = requestData.nativeCurrency?.symbol
    const nativeAssetName = requestData.nativeCurrency?.name

    try {
      return {
        name,
        rpcUrls,
        selectedRpcUrl: rpcUrls[rpcUrlIndex]!,
        chainId: BigInt(requestData.chainId),
        nativeAssetSymbol,
        nativeAssetName,
        explorerUrl: requestData.blockExplorerUrls?.[0],
        iconUrls: requestData.iconUrls || []
      }
    } catch (error) {
      console.error(error)
      return undefined
    }
  }, [areParamsValid, requestData, existingNetwork, rpcUrls, rpcUrlIndex])

  const isRpcUpdateRequested = useMemo(
    () =>
      networkDetails?.selectedRpcUrl &&
      networkDetails.selectedRpcUrl !== networkAlreadyAdded?.selectedRpcUrl &&
      networkDetails.rpcUrls.length === 1,
    [networkAlreadyAdded?.selectedRpcUrl, networkDetails]
  )

  // The app's RPC is checked when it's about to be used: for a network the user doesn't have, and
  // when the app asks to switch a network the user has to it. A disabled network is enabled with
  // the RPC the user configured, so the app's one isn't checked then.
  // `existingNetwork` is undefined until it's known whether the network is a disabled one
  const shouldCheckRequestedRpc =
    existingNetwork === null && (!networkAlreadyAdded || !!isRpcUpdateRequested)
  // The first press of the primary button checks the RPC, and the next one uses it
  const isRpcCheckNeeded = shouldCheckRequestedRpc && !isRpcCheckRequested

  useEffect(() => {
    if (!networkDetails || !shouldCheckRequestedRpc) return
    // Contacts the app's server, so only once the user asks for it
    if (!isRpcCheckRequested) return
    // The user already answered. Rejecting clears the info, which would otherwise check the
    // app's RPC again while the rejected request is still on screen
    if (isActionButtonPressed) return
    // Already being checked. Without this, the update that the dispatch below causes would
    // run this again and check the same RPC twice. It's dispatched again if the info is cleared.
    // What's left over for this RPC from before the user asked isn't reused, as it may be an
    // RPC error that would otherwise block the request for good
    const rpcCheckKey = `${networkDetails.chainId}:${networkDetails.selectedRpcUrl}`
    if (
      requestedRpcCheckRef.current === rpcCheckKey &&
      networkToAddOrUpdate?.chainId === networkDetails.chainId &&
      networkToAddOrUpdate.rpcUrl === networkDetails.selectedRpcUrl
    )
      return

    requestedRpcCheckRef.current = rpcCheckKey
    networksDispatch({
      type: 'method',
      params: {
        method: 'setNetworkToAddOrUpdate',
        args: [{ chainId: networkDetails.chainId, rpcUrl: networkDetails.selectedRpcUrl }]
      }
    })
  }, [
    networksDispatch,
    rpcUrlIndex,
    networkDetails,
    shouldCheckRequestedRpc,
    isRpcCheckRequested,
    isActionButtonPressed,
    networkToAddOrUpdate?.chainId,
    networkToAddOrUpdate?.rpcUrl
  ])

  // Only the info fetched for this request is used. What's there may be left over from
  // another request or from the network settings, e.g. for another network or RPC. Info left
  // over for this same RPC is used only once the user asks for the check - otherwise an RPC
  // error from an earlier request would block the check button before the user pressed it
  const isNetworkInfoForThisRequest =
    shouldCheckRequestedRpc &&
    isRpcCheckRequested &&
    !!networkDetails &&
    networkToAddOrUpdate?.chainId === networkDetails.chainId &&
    networkToAddOrUpdate.rpcUrl === networkDetails.selectedRpcUrl
  const networkInfo = isNetworkInfoForThisRequest ? networkToAddOrUpdate?.info : undefined

  const features = useMemo(() => {
    if (existingNetwork)
      return getFeatures(
        {
          ...existingNetwork,
          isOptimistic: !!existingNetwork.isOptimistic,
          flagged: !!existingNetwork.flagged
        },
        existingNetwork,
        isTokenPricesEnabled
      )

    // Not checked until the user asks, so every feature is shown as unknown instead of loading
    if (isRpcCheckNeeded) return getFeatures(undefined, undefined, isTokenPricesEnabled)
    if (!networkInfo) return NETWORK_INFO_PENDING_FEATURES

    return getFeatures(networkInfo, undefined, isTokenPricesEnabled)
  }, [existingNetwork, isRpcCheckNeeded, networkInfo, isTokenPricesEnabled])

  const isCheckingNetwork = useMemo(() => {
    // Not known yet whether the app's RPC is to be checked
    if (existingNetwork === undefined) return true
    if (!shouldCheckRequestedRpc || !isRpcCheckRequested) return false

    return isNetworkInfoPending(networkInfo)
  }, [existingNetwork, shouldCheckRequestedRpc, isRpcCheckRequested, networkInfo])

  const handleCheckRpc = useCallback(() => {
    requestedRpcCheckRef.current = undefined
    setIsRpcCheckRequested(true)
  }, [])

  useEffect(() => {
    if (!userRequest) return
    if (statuses.addNetwork === 'SUCCESS') {
      setSuccessStateText(t('successfully added to your wallet.'))
    } else if (statuses.updateNetwork === 'SUCCESS') {
      setSuccessStateText(t('successfully enabled.'))
    } else if (statuses.addNetwork === 'ERROR' || statuses.updateNetwork === 'ERROR') {
      setIsActionButtonPressed(false)
    }
  }, [t, statuses.addNetwork, userRequest, statuses.updateNetwork])

  const handleDenyButtonPress = useCallback(() => {
    if (!userRequest) return

    setIsActionButtonPressed(true)
    requestsDispatch({
      type: 'method',
      params: {
        method: 'rejectUserRequests',
        args: [t('User rejected the request.') as string, [userRequest.id]]
      }
    })
    networksDispatch({
      type: 'method',
      params: {
        method: 'setNetworkToAddOrUpdate',
        args: [null]
      }
    })
  }, [userRequest, t, requestsDispatch, networksDispatch])

  const handleCloseOnAlreadyAdded = useCallback(() => {
    if (!userRequest) return

    setIsActionButtonPressed(true)
    setIsCloseButtonPressed(true)
    requestsDispatch({
      type: 'method',
      params: {
        method: 'resolveUserRequest',
        args: [null, userRequest.id]
      }
    })
    networksDispatch({
      type: 'method',
      params: {
        method: 'setNetworkToAddOrUpdate',
        args: [null]
      }
    })
  }, [userRequest, requestsDispatch, networksDispatch])

  const handleUpdateNetwork = useCallback(() => {
    if (!networkDetails || !userRequest) return
    if (isRpcCheckNeeded) {
      handleCheckRpc()
      return
    }

    setIsActionButtonPressed(true)

    const matchedNetwork = networks.find((n) => n.chainId === networkDetails.chainId)
    if (!matchedNetwork?.rpcUrls) return

    const updatedRpcUrls = matchedNetwork.rpcUrls.filter(
      (url) => url !== networkDetails.selectedRpcUrl
    )

    networksDispatch({
      type: 'method',
      params: {
        method: 'updateNetwork',
        args: [
          {
            rpcUrls: Array.from(new Set([...updatedRpcUrls, networkDetails.selectedRpcUrl])),
            selectedRpcUrl: networkDetails.selectedRpcUrl
          },
          networkDetails.chainId
        ]
      }
    })

    requestsDispatch({
      type: 'method',
      params: {
        method: 'resolveUserRequest',
        args: [null, userRequest.id]
      }
    })
  }, [
    userRequest,
    networksDispatch,
    requestsDispatch,
    networkDetails,
    networks,
    isRpcCheckNeeded,
    handleCheckRpc
  ])

  const handlePrimaryButtonPress = useCallback(() => {
    if (!networkDetails) return
    if (isRpcCheckNeeded) {
      handleCheckRpc()
      return
    }
    setIsActionButtonPressed(true)
    if (existingNetwork) {
      networksDispatch({
        type: 'method',
        params: {
          method: 'updateNetwork',
          args: [
            {
              disabled: false
            },
            existingNetwork.chainId
          ]
        }
      })
    } else {
      networksDispatch({
        type: 'method',
        params: {
          method: 'addNetwork',
          args: [networkDetails]
        }
      })
    }
  }, [networksDispatch, existingNetwork, networkDetails, isRpcCheckNeeded, handleCheckRpc])

  const handleRetryWithDifferentRpcUrl = useCallback(() => {
    setRpcUrlIndex((prev) => prev + 1)
  }, [])

  const resolveButtonText = useMemo(() => {
    if (isRpcCheckNeeded) return t('Check RPC')
    if (shouldCheckRequestedRpc && isCheckingNetwork) return t('Checking RPC...')
    if (existingNetwork && (statuses.updateNetwork === 'LOADING' || isActionButtonPressed)) {
      return t('Enabling network...')
    }
    if (!existingNetwork && (statuses.addNetwork === 'LOADING' || isActionButtonPressed)) {
      return t('Adding network...')
    }

    return existingNetwork ? t('Enable network') : t('Add network')
  }, [
    isRpcCheckNeeded,
    shouldCheckRequestedRpc,
    isCheckingNetwork,
    existingNetwork,
    isActionButtonPressed,
    statuses.addNetwork,
    statuses.updateNetwork,
    t
  ])

  const updateButtonText = useMemo(() => {
    if (isRpcCheckNeeded) return t('Check RPC')
    if (shouldCheckRequestedRpc && isCheckingNetwork) return t('Checking RPC...')

    return t('Update network')
  }, [isRpcCheckNeeded, shouldCheckRequestedRpc, isCheckingNetwork, t])

  const closeButtonText = useMemo(() => {
    if (!userRequest?.meta.hasNextRequest) return t('Close')

    return isCloseButtonPressed ? t('Opening next request...') : t('Next request')
  }, [t, userRequest?.meta.hasNextRequest, isCloseButtonPressed])

  const view: 'loading' | 'add' | 'update' | 'alreadyAdded' = useMemo(() => {
    if (!userRequest) return 'loading'
    if (networkAlreadyAdded) {
      if (isRpcUpdateRequested) return 'update'
      return 'alreadyAdded'
    }

    return 'add'
  }, [isRpcUpdateRequested, networkAlreadyAdded, userRequest])

  const holdToProceedTexts = useMemo(() => {
    if (view === 'update') {
      return { text: t('Hold to update network'), completeText: t('Update network') }
    }

    return {
      text: existingNetwork ? t('Hold to enable network') : t('Hold to add network'),
      completeText: resolveButtonText
    }
  }, [view, existingNetwork, resolveButtonText, t])

  const { banners: dappSafetyBanners, holdToProceed: dappSafetyHoldToProceed } =
    useCurrentRequestDappSafety(holdToProceedTexts)
  // Holding is asked only for the press that adds or updates the network, not for the check
  const holdToProceed = isRpcCheckNeeded || isCheckingNetwork ? undefined : dappSafetyHoldToProceed

  return {
    t,
    userRequest,
    statuses,
    features,
    isCheckingNetwork,
    existingNetwork,
    isActionButtonPressed,
    successStateText,
    requestData,
    areParamsValid,
    networkAlreadyAdded,
    rpcUrls,
    rpcUrlIndex,
    networkDetails,
    isRpcUpdateRequested,
    handleDenyButtonPress,
    handleCloseOnAlreadyAdded,
    handleUpdateNetwork,
    handlePrimaryButtonPress,
    handleRetryWithDifferentRpcUrl,
    resolveButtonText,
    updateButtonText,
    closeButtonText,
    isCloseButtonPressed,
    dappSafetyBanners,
    holdToProceed,
    view
  }
}

export default useAddOrUpdateNetwork
