import React, { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable } from 'react-native'

import { getCoinGeckoTokenApiUrl, getCoinGeckoTokenUrl } from '@ambire-common/consts/coingecko'
import { Network } from '@ambire-common/interfaces/network'
import { CustomToken } from '@ambire-common/libs/portfolio/customToken'
import CoingeckoLogo from '@common/assets/svg/CoingeckoLogo'
import CheckIcon from '@common/assets/svg/CheckIcon'
import Badge from '@common/components/Badge'
import Spinner from '@common/components/Spinner'
import useTheme from '@common/hooks/useTheme'
import useToast from '@common/hooks/useToast'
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

const CoingeckoConfirmedBadge = ({ text, address, network, containerStyle }: Props) => {
  const { addToast } = useToast()
  const { theme } = useTheme()
  const { t } = useTranslation()
  const [coinGeckoTokenSlug, setCoinGeckoTokenSlug] = useState('')
  const [isTokenInfoLoading, setIsTokenInfoLoading] = useState(false)

  const onCoingeckoBadgePress = useCallback(async () => {
    try {
      await openInTab({ url: getCoinGeckoTokenUrl(coinGeckoTokenSlug) })
    } catch {
      addToast(t('Could not open token info'), { type: 'error' })
    }
  }, [addToast, coinGeckoTokenSlug, t])

  useEffect(() => {
    if (coinGeckoTokenSlug) return // already fetched
    if (!address || !network) return

    const tokenAddr = address
    const geckoChainId = network.platformId
    const geckoNativeCoinId = network.nativeAssetId
    const tokenInfoUrl = getCoinGeckoTokenApiUrl({ tokenAddr, geckoChainId, geckoNativeCoinId })

    const abortController = new AbortController()
    const signal = abortController.signal
    setIsTokenInfoLoading(true)
    fetch(tokenInfoUrl, { signal })
      .then((response) => response.json())
      .then((result) => !signal.aborted && setCoinGeckoTokenSlug(result.web_slug))
      .finally(() => !signal.aborted && setIsTokenInfoLoading(false))

    return () => abortController.abort()
  }, [addToast, t, address, network, coinGeckoTokenSlug])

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
