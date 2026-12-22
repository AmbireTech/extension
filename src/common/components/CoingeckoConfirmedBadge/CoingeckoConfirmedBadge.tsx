import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable } from 'react-native'

import { getCoinGeckoTokenApiUrl, getCoinGeckoTokenUrl } from '@ambire-common/consts/coingecko'
import { Network } from '@ambire-common/interfaces/network'
import { CustomToken } from '@ambire-common/libs/portfolio/customToken'
import CoingeckoLogo from '@common/assets/svg/CoingeckoLogo'
import CheckIcon from '@common/assets/svg/CheckIcon'
import Badge from '@common/components/Badge'
import Spinner from '@common/components/Spinner'
import useController from '@common/hooks/useController'
import useTheme from '@common/hooks/useTheme'
import useToast from '@common/hooks/useToast'
import { selectIsTokenPricesEnabled } from '@common/selectors/featureFlags'
import { openInTab } from '@common/utils/links'

// The badge's own icon size, and the gap between its two icons
const BADGE_ICON_SIZE = 12
const BADGE_ICON_GAP = 2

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
  const { addToast } = useToast()
  const { theme } = useTheme()
  const { t } = useTranslation()
  const [tokenInfoLookup, setTokenInfoLookup] = useState<TokenInfoLookup | null>(null)
  // The badge asks CoinGecko about the token, so it stays off while token prices are off
  const { state: isTokenPricesEnabled } = useController(
    'FeatureFlagsController',
    selectIsTokenPricesEnabled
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
    <Pressable style={containerStyle} onPress={onCoingeckoBadgePress}>
      <Badge type="success" text={text} style={{ columnGap: BADGE_ICON_GAP }}>
        <CheckIcon color={theme.successText} width={BADGE_ICON_SIZE} height={BADGE_ICON_SIZE} />
        <CoingeckoLogo width={BADGE_ICON_SIZE} height={BADGE_ICON_SIZE} />
      </Badge>
    </Pressable>
  )
}

export default React.memo(CoingeckoConfirmedBadge)
