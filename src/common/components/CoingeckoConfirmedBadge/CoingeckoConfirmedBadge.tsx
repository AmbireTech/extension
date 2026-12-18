import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable } from 'react-native'

import { getCoinGeckoTokenApiUrl, getCoinGeckoTokenUrl } from '@ambire-common/consts/coingecko'
import { Network } from '@ambire-common/interfaces/network'
import { CustomToken } from '@ambire-common/libs/portfolio/customToken'
import CoingeckoIcon from '@common/assets/svg/CoingeckoIcon'
import SuccessIcon from '@common/assets/svg/SuccessIcon'
import Spinner from '@common/components/Spinner'
import Text from '@common/components/Text'
import useController from '@common/hooks/useController'
import useTheme from '@common/hooks/useTheme'
import useToast from '@common/hooks/useToast'
import { selectIsTokenPricesKnownEnabled } from '@common/selectors/featureFlags'
import spacings from '@common/styles/spacings'
import { openInTab } from '@common/utils/links'

import getStyles from './styles'

type Props = {
  text: string
  containerStyle?: any
  address: CustomToken['address']
  network?: Network
}

/** What CoinGecko answered about the token at `url`: its page, or nothing when it isn't listed */
type TokenInfoLookup = {
  url: string
  slug: string
}

const CoingeckoConfirmedBadge = ({ text, address, network, containerStyle }: Props) => {
  const { styles } = useTheme(getStyles)
  const { addToast } = useToast()
  const { theme } = useTheme()
  const { t } = useTranslation()
  const [tokenInfoLookup, setTokenInfoLookup] = useState<TokenInfoLookup | null>(null)
  // The badge asks CoinGecko about the token, so it stays off while token prices are off, and
  // until the privacy settings have loaded
  const { state: isTokenPricesEnabled } = useController(
    'FeatureFlagsController',
    selectIsTokenPricesKnownEnabled
  )

  const tokenInfoUrl = useMemo(() => {
    if (!isTokenPricesEnabled || !address || !network) return null

    return getCoinGeckoTokenApiUrl({
      tokenAddr: address,
      geckoChainId: network.platformId,
      geckoNativeCoinId: network.nativeAssetId
    })
  }, [address, isTokenPricesEnabled, network])

  // A lookup of another token (or none yet) means the one of this token is still loading
  const lookupOfThisToken =
    tokenInfoUrl && tokenInfoLookup?.url === tokenInfoUrl ? tokenInfoLookup : null
  const isTokenInfoLoading = !!tokenInfoUrl && !lookupOfThisToken
  const coinGeckoTokenSlug = lookupOfThisToken?.slug ?? ''

  const onCoingeckoBadgePress = useCallback(async () => {
    try {
      await openInTab({ url: getCoinGeckoTokenUrl(coinGeckoTokenSlug) })
    } catch {
      addToast(t('Could not open token info'), { type: 'error' })
    }
  }, [addToast, coinGeckoTokenSlug, t])

  useEffect(() => {
    if (!tokenInfoUrl) return

    const abortController = new AbortController()
    const { signal } = abortController
    fetch(tokenInfoUrl, { signal })
      .then((response) => response.json())
      .then((result: { web_slug?: string }) => {
        if (signal.aborted) return

        setTokenInfoLookup({ url: tokenInfoUrl, slug: result.web_slug ?? '' })
      })
      .catch((error) => {
        if (signal.aborted) return

        // CoinGecko can be unreachable or limit the requests, then the badge just isn't shown
        console.error('CoingeckoConfirmedBadge: looking up the token on CoinGecko failed', error)
        setTokenInfoLookup({ url: tokenInfoUrl, slug: '' })
      })

    return () => abortController.abort()
  }, [tokenInfoUrl])

  if (isTokenInfoLoading) return <Spinner style={{ width: 16, height: 16 }} />

  // Ideally, there could be an error state or something. But not displaying the badge is also fine.
  if (!coinGeckoTokenSlug) return null

  return (
    <Pressable style={[styles.container, containerStyle]} onPress={onCoingeckoBadgePress}>
      <Text weight="medium" fontSize={10} color={theme.success400} style={spacings.mrMi}>
        {text}
      </Text>
      <SuccessIcon color={theme.success400} width={20} height={20} withCirc={false} />
      <CoingeckoIcon width={20} height={20} />
    </Pressable>
  )
}

export default React.memo(CoingeckoConfirmedBadge)
