import React, { FC, memo, useCallback, useEffect, useMemo, useState } from 'react'

import { CollectionResult, TokenResult } from '@ambire-common/libs/portfolio'
import { resolveAssetInfo } from '@ambire-common/services/assetInfo'
import useBenzinNetworksContext from '@benzin/hooks/useBenzinNetworksContext'
import SkeletonLoader from '@common/components/SkeletonLoader'
import { TextType } from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import useToast from '@common/hooks/useToast'
import { SPACING_TY } from '@common/styles/spacings'

import HumanizerAddress from '../HumanizerAddress'
import Nft from './components/Nft'
import Token from './components/Token'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

interface Props {
  address: string
  value: bigint
  sizeMultiplierSize?: number
  textType?: TextType
  chainId: bigint
  tokenMarginRight?: number
  tokenIconContainerSize?: number
  nftIconPosition?: 'left' | 'right'
  /**
   * The token's symbol and decimals, when the caller already knows them for certain. The token is
   * then shown right away, without looking it up.
   */
  knownTokenInfo?: { symbol: string; decimals: number }
  /** Shown in place of the amount, next to the token, e.g. "Unlimited" for "Unlimited USDC" */
  amountLabel?: string
}

const selectPortfolio = (state: AllControllersMappingType['SelectedAccountController']) =>
  state.portfolio
const selectNetworks = (state: AllControllersMappingType['NetworksController']) => state.networks

const TokenOrNft: FC<Props> = ({
  value,
  address,
  textType = 'rowTitle',
  chainId,
  sizeMultiplierSize = 1,
  tokenMarginRight,
  tokenIconContainerSize,
  nftIconPosition,
  knownTokenInfo,
  amountLabel
}) => {
  const marginRight =
    tokenMarginRight !== undefined ? tokenMarginRight : SPACING_TY * sizeMultiplierSize
  const { addToast } = useToast()
  const [assetInfo, setAssetInfo] = useState<{
    tokenInfo?: Pick<TokenResult, 'symbol' | 'decimals'>
    nftInfo?: CollectionResult
  }>(() => (knownTokenInfo ? { tokenInfo: knownTokenInfo } : {}))
  const { state: portfolio } = useController('SelectedAccountController', selectPortfolio)
  const { dispatchAndWait } = useController('ProvidersController')

  const { t } = useTranslation()
  const { state: controllerNetworks } = useController('NetworksController', selectNetworks)
  const { benzinNetworks, addNetwork } = useBenzinNetworksContext()
  // Component used across Benzin and Extension, make sure to always set networks
  const networks = controllerNetworks ?? benzinNetworks
  const network = useMemo(
    () => networks.find((n) => n.chainId === chainId) || null,
    [networks, chainId]
  )

  const [fallbackName, setFallbackName] = useState<string | undefined>()

  const fetchFallbackNameIfNeeded = useCallback(
    async (_assetInfo: any) => {
      if (_assetInfo.nftInfo || _assetInfo.tokenInfo) return
      const name = await dispatchAndWait({
        type: 'method',
        params: {
          method: 'callContractAndSendResToUi',
          args: [
            {
              chainId,
              address,
              method: 'name',
              abi: 'function name() view returns(string)',
              args: []
            }
          ]
        }
      }).catch(console.error)
      if (name) setFallbackName(name)
    },
    [address, chainId, dispatchAndWait]
  )

  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const timeout = setTimeout(() => setIsLoading(false), 3000)
    return () => clearTimeout(timeout)
  }, [])

  useEffect(() => {
    // Nothing to look up, and the lookup would replace it with what it found
    if (knownTokenInfo) return
    if (addNetwork && chainId && !network) {
      addNetwork(chainId)
      return
    }
    const tokenFromPortfolio = portfolio?.tokens?.find(
      (token) =>
        token.address.toLowerCase() === address.toLowerCase() && token.chainId === network?.chainId
    )
    const nftFromPortfolio = portfolio?.collections?.find(
      (c) => c.address.toLowerCase() === address.toLowerCase() && c.chainId === network?.chainId
    )
    if (tokenFromPortfolio || nftFromPortfolio)
      setAssetInfo({ tokenInfo: tokenFromPortfolio, nftInfo: nftFromPortfolio })
    else if (network)
      resolveAssetInfo(
        address,
        network,
        // Only the symbol and decimals are shown, so no price is requested
        (_assetInfo: any) => {
          setAssetInfo(_assetInfo)
          fetchFallbackNameIfNeeded(_assetInfo).catch(console.error)
        }
      ).catch((e) => {
        fetchFallbackNameIfNeeded({}).catch(console.error)
        console.error(e)
      })
  }, [
    fetchFallbackNameIfNeeded,
    address,
    network,
    addToast,
    portfolio?.collections,
    portfolio?.tokens,
    t,
    addNetwork,
    chainId,
    knownTokenInfo
  ])

  if (!assetInfo.nftInfo && !assetInfo.tokenInfo)
    if (isLoading)
      return <SkeletonLoader width={140} height={24} appearance="secondaryBackground" />
    // @NOTE: temporary solution as a fallback mechanism for ERC-1155 tokens which we do not support currently.
    // A text such as "Unlimited" replaces the amount, which is no token id
    else if (fallbackName)
      return (
        <HumanizerAddress
          address={address}
          highestPriorityAlias={
            amountLabel
              ? `${t(amountLabel, { skipInterpolation: true })} ${fallbackName}`
              : `${fallbackName} #${value}`
          }
          marginRight={marginRight}
          type={textType}
          chainId={chainId}
        />
      )
    else
      return (
        <Token
          textType={textType}
          network={network ?? undefined}
          address={address}
          amount={value}
          amountLabel={amountLabel}
          tokenInfo={assetInfo?.tokenInfo}
          marginRight={marginRight}
          chainId={chainId}
          tokenIconContainerSize={tokenIconContainerSize}
        />
      )

  // A text such as "Unlimited" replaces an amount, so the value is no NFT id
  if (network && assetInfo.nftInfo && !assetInfo.tokenInfo && !amountLabel)
    return (
      <Nft
        address={address}
        network={network}
        networks={networks}
        tokenId={value}
        nftInfo={assetInfo.nftInfo}
        textType={textType}
        iconSize={tokenIconContainerSize}
        iconPosition={nftIconPosition}
        hideSendNft
      />
    )

  return (
    <Token
      textType={textType}
      network={network ?? undefined}
      address={address}
      amount={value}
      amountLabel={amountLabel}
      tokenInfo={assetInfo?.tokenInfo}
      marginRight={marginRight}
      chainId={chainId}
      tokenIconContainerSize={tokenIconContainerSize}
    />
  )
}

export default memo(TokenOrNft)
