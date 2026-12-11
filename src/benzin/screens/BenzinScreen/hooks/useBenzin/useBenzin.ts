import { useCallback, useEffect, useMemo, useState } from 'react'
import { Linking } from 'react-native'

import { BUNDLER } from '@ambire-common/consts/bundlers'
import {
  AccountOpIdentifiedBy,
  SubmittedAccountOp
} from '@ambire-common/libs/accountOp/submittedAccountOp'
import { relayerCall } from '@ambire-common/libs/relayerCall/relayerCall'
import { BundlerSwitcher } from '@ambire-common/services/bundlers/bundlerSwitcher'
import { getBenzinUrlParams } from '@ambire-common/utils/benzin'
import useBenzinNetworksContext from '@benzin/hooks/useBenzinNetworksContext'
import useSteps from '@benzin/screens/BenzinScreen/hooks/useSteps'
import { ActiveStepType } from '@benzin/screens/BenzinScreen/interfaces/steps'
import { isWeb } from '@common/config/env'
import useController from '@common/hooks/useController'
import useRoute from '@common/hooks/useRoute'
import useToast from '@common/hooks/useToast'
import { setStringAsync } from '@common/utils/clipboard'
import { fetchWithRelayerCustomHeaders } from '@common/utils/relayerCustomHeaders'
import { RELAYER_URL } from '@env'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'
import getExplorerLink from '@common/utils/getExplorerLink'

const fetch = fetchWithRelayerCustomHeaders as any
const standardOptions = {
  fetch,
  callRelayer: relayerCall.bind({ url: RELAYER_URL, fetch })
}

interface BenzinParams {
  txnId?: string | null
  userOpHash?: string | null
  relayerId?: string | null
  chainId?: string | null
  bundler?: string | null
}

interface Props {
  onOpenExplorer?: () => void
  extensionAccOp?: SubmittedAccountOp
  params?: BenzinParams
}

const getParams = (search?: string) => {
  const params = new URLSearchParams(search)

  return {
    txnId: params.get('txnId') ?? null,
    userOpHash: params.get('userOpHash') ?? null,
    relayerId: params.get('relayerId') ?? null,
    chainId: params.get('chainId'),
    bundler: params.get('bundler') ?? null
  }
}

const selectNetworks = (state: AllControllersMappingType['NetworksController']) => state.networks

const useBenzin = ({ onOpenExplorer, extensionAccOp, params: directParams }: Props = {}) => {
  const { addToast } = useToast()
  const route = useRoute()
  const routeParams = getParams(route?.search)
  const { txnId, userOpHash, relayerId, chainId, bundler } = directParams
    ? {
        txnId: directParams.txnId ?? null,
        userOpHash: directParams.userOpHash ?? null,
        relayerId: directParams.relayerId ?? null,
        chainId: directParams.chainId ?? null,
        bundler: directParams.bundler ?? null
      }
    : routeParams

  const { state: networks } = useController('NetworksController', selectNetworks)
  const {
    benzinNetworks,
    loadingBenzinNetworks = [],
    addNetwork,
    notFoundNetworks
  } = useBenzinNetworksContext()
  const bigintChainId = BigInt(chainId || '') || 0n
  const actualNetworks = networks ?? benzinNetworks
  const areNetworksLoaded = actualNetworks && actualNetworks.length
  const isNetworkLoading = loadingBenzinNetworks.includes(bigintChainId)
  const [activeStep, setActiveStep] = useState<ActiveStepType>('signed')
  const isInitialized =
    !isNetworkLoading && areNetworksLoaded && (!!extensionAccOp || activeStep !== 'signed')

  const network = useMemo(() => {
    return actualNetworks.find((n) => n.chainId === bigintChainId) || null
  }, [actualNetworks, bigintChainId])

  const { dispatch: providerDispatch, state: providersState } = useController('ProvidersController')
  // Undefined until the controller emits its first update, which can land after
  // the network is already known, because the networks ship with the build
  const providers = providersState?.providers

  useEffect(() => {
    if (!network) return
    // Ask for the provider while the state is still missing too, otherwise a network
    // the controller cannot auto-initialize (any chain outside the ones predefined in
    // ambire-common) never gets one. Setting it twice is a no-op.
    if (providers?.[network.chainId.toString()]) return

    providerDispatch({ type: 'method', params: { method: 'syncProvider', args: [network] } })
  }, [network, providers, providerDispatch])

  const switcher = useMemo(() => {
    if (!network) return null
    return new BundlerSwitcher(
      network,
      () => {
        return false
      },
      {
        canDelegate: false,
        preferredBundler: (bundler as BUNDLER) ?? undefined
      }
    )
  }, [network, bundler])

  const stepsState = useSteps({
    txnId,
    userOpHash,
    relayerId,
    network,
    standardOptions,
    setActiveStep,
    switcher,
    extensionAccOp,
    networks: actualNetworks
  })

  const getIdentifiedBy = useCallback((): AccountOpIdentifiedBy => {
    if (relayerId) return { type: 'Relayer', identifier: relayerId }
    if (userOpHash)
      return {
        type: 'UserOperation',
        identifier: userOpHash,
        bundler: switcher ? switcher.getBundler().getName() : undefined
      }
    return { type: 'Transaction', identifier: txnId as string }
  }, [relayerId, userOpHash, switcher, txnId])

  useEffect(() => {
    if (areNetworksLoaded && !network && bigintChainId) {
      addNetwork(bigintChainId)
    }
  }, [bigintChainId, network, isNetworkLoading, addNetwork, areNetworksLoaded])

  const handleCopyText = useCallback(async () => {
    try {
      let address = isWeb ? window.location.href : ''

      if (chainId) {
        address = `https://explorer.ambire.com/${getBenzinUrlParams({
          chainId,
          txnId: stepsState.txnId,
          identifiedBy: getIdentifiedBy()
        })}`
      }

      await setStringAsync(address)
    } catch {
      addToast('Error copying to clipboard', { type: 'error' })
    }
    addToast('Copied to clipboard!')
  }, [addToast, chainId, stepsState.txnId, getIdentifiedBy])

  const handleOpenExplorer = useCallback(async () => {
    if (!network?.explorerUrl) return

    const link = stepsState.txnId
      ? getExplorerLink(network.explorerUrl, `tx/${stepsState.txnId}`)
      : `https://jiffyscan.xyz/userOpHash/${userOpHash}?network=${network.name.toLowerCase()}`
    if (!link) return

    try {
      await Linking.openURL(link)
    } catch {
      addToast('Error opening explorer', { type: 'error' })
    }
    onOpenExplorer && onOpenExplorer()
  }, [network, userOpHash, stepsState.txnId, onOpenExplorer, addToast])

  const showCopyBtn = useMemo(() => {
    if (!network) return false
    if (extensionAccOp && extensionAccOp.identifiedBy?.type === 'MultipleTxns') return false

    const isRejected = stepsState.finalizedStatus?.status === 'rejected'
    return !isRejected
  }, [network, stepsState.finalizedStatus?.status, extensionAccOp])

  const showOpenExplorerBtn = useMemo(() => {
    if (!network) return false
    // do not show the button until a txId is confirmed
    if (!stepsState.txnId) return false

    const isRejected = stepsState.finalizedStatus?.status === 'rejected'
    return !isRejected
  }, [network, stepsState.finalizedStatus?.status, stepsState.txnId])

  const disableOpenExplorerBtn = useMemo(() => {
    const accountOp = stepsState.submittedAccountOp || extensionAccOp

    return accountOp?.identifiedBy?.type === 'MultipleTxns' && accountOp.calls.length > 1
  }, [extensionAccOp, stepsState.submittedAccountOp])

  if (!chainId || (!txnId && !userOpHash && !relayerId)) return null

  return {
    activeStep,
    handleCopyText,
    handleOpenExplorer,
    stepsState,
    network,
    txnId: stepsState.txnId,
    userOpHash,
    bigintChainId,
    showCopyBtn,
    showOpenExplorerBtn,
    disableOpenExplorerBtn,
    isInitialized,
    isNetworkNotFound: notFoundNetworks.includes(bigintChainId)
  }
}

export default useBenzin
