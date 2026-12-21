import React, { useEffect, useState } from 'react'
import { Image, ImageSourcePropType, View } from 'react-native'

import walletStakingIcon from '@common/assets/images/WalletStakingIcon.png'
import ActivityReceiveIcon from '@common/assets/svg/ActivityReceiveIcon'
import AmbireLogo from '@common/assets/svg/AmbireLogo'
import GasTankIcon from '@common/assets/svg/GasTankIcon'
import SafeLogo, { SAFE_ICON_INLINE_SCALE } from '@common/assets/svg/SafeLogo'
import SendIcon from '@common/assets/svg/SendIcon'
import SwapIcon from '@common/assets/svg/SwapIcon'
import ManifestImage from '@common/components/ManifestImage'
import TokenIcon from '@common/components/TokenIcon'
import useTheme from '@common/hooks/useTheme'
import useIsDappIconHidden from '@common/hooks/useIsDappIconHidden'
import spacings from '@common/styles/spacings'
import { getIconTileRadius } from '@common/styles/utils/common'
import { checkIfImageExists } from '@common/utils/checkIfImageExists'

import type { DappInteraction, DisplayBalanceChange } from './types'

const dappIconAvailabilityCache = new Map<string, boolean>()

export const stylesForIcons = {
  manifestImage: {
    backgroundColor: 'transparent'
  },
  dappIconWrapper: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    // A circle for the action glyphs (Send, Swap, Receive), see `appIconShape` for apps
    borderRadius: 12,
    ...spacings.mrTy
  },
  appIconShape: {
    borderRadius: getIconTileRadius(24)
  },
  balanceIconWrapper: {
    width: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    // In place of a token icon, so round like one
    borderRadius: 8
  },
  arrowDownIcon: {
    transform: [{ rotate: '90deg' }]
  }
} as const

export const BalanceChangeToken = ({ change }: { change: DisplayBalanceChange }) => {
  const { theme } = useTheme()

  if (change.iconType === 'gasTank') {
    return (
      <View style={spacings.mlTy}>
        <View style={[stylesForIcons.balanceIconWrapper, { backgroundColor: theme.accentTint }]}>
          <GasTankIcon width={10} height={10} color={theme.primaryAccent} />
        </View>
      </View>
    )
  }

  return (
    <View style={spacings.mlTy}>
      <TokenIcon
        width={13}
        height={13}
        withContainer
        containerHeight={16}
        containerWidth={16}
        withNetworkIcon={false}
        address={change.address}
        chainId={change.chainId}
      />
    </View>
  )
}

export const DappInteractionIcon = ({ interaction }: { interaction: DappInteraction }) => {
  const { theme } = useTheme()
  const isDappIconHidden = useIsDappIconHidden()
  // The icon of the app that made the request, see `useIsDappIconHidden`. Not even checked then,
  // as the check loads it
  const iconUrl = isDappIconHidden ? undefined : interaction.iconUrl
  const [hasIcon, setHasIcon] = useState<boolean | null>(
    iconUrl ? (dappIconAvailabilityCache.get(iconUrl) ?? null) : false
  )

  useEffect(() => {
    if (!iconUrl) {
      setHasIcon(false)
      return
    }

    const cachedAvailability = dappIconAvailabilityCache.get(iconUrl)
    if (cachedAvailability !== undefined) {
      setHasIcon(cachedAvailability)
      return
    }

    let isMounted = true

    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    ;(async () => {
      const iconExists = await checkIfImageExists(iconUrl)
      dappIconAvailabilityCache.set(iconUrl, iconExists)

      if (isMounted) setHasIcon(iconExists)
    })()

    return () => {
      isMounted = false
    }
  }, [iconUrl])

  if (interaction.iconType === 'send') {
    return (
      <View style={[stylesForIcons.dappIconWrapper, { backgroundColor: theme.neutral200 }]}>
        <SendIcon width={20} height={20} color={theme.tertiaryText} />
      </View>
    )
  }

  if (interaction.iconType === 'safe') {
    const safeIconSize = 20 * SAFE_ICON_INLINE_SCALE

    return (
      <View
        style={[
          stylesForIcons.dappIconWrapper,
          stylesForIcons.appIconShape,
          { backgroundColor: theme.neutral200 }
        ]}
      >
        <SafeLogo width={safeIconSize} height={safeIconSize} />
      </View>
    )
  }

  if (interaction.iconType === 'ambire') {
    return (
      <View
        style={[
          stylesForIcons.dappIconWrapper,
          stylesForIcons.appIconShape,
          { backgroundColor: theme.neutral200 }
        ]}
      >
        <AmbireLogo width={16} height={16} color={theme.tertiaryText} />
      </View>
    )
  }

  if (interaction.iconType === 'walletStaking') {
    return (
      <View
        style={[
          stylesForIcons.dappIconWrapper,
          stylesForIcons.appIconShape,
          { overflow: 'hidden' }
        ]}
      >
        <Image
          source={walletStakingIcon as ImageSourcePropType}
          resizeMode="contain"
          style={{ position: 'static' }}
        />
      </View>
    )
  }

  if (interaction.iconType === 'swap') {
    return (
      <View style={[stylesForIcons.dappIconWrapper, { backgroundColor: theme.neutral200 }]}>
        <SwapIcon width={20} height={20} color={theme.tertiaryText} />
      </View>
    )
  }

  if (interaction.iconType === 'receive') {
    return (
      <View style={[stylesForIcons.dappIconWrapper, { backgroundColor: theme.neutral200 }]}>
        <ActivityReceiveIcon width={20} height={20} />
      </View>
    )
  }

  if (!iconUrl || !hasIcon) return null

  return (
    <View
      style={[
        stylesForIcons.dappIconWrapper,
        stylesForIcons.appIconShape,
        { backgroundColor: theme.neutral200 }
      ]}
    >
      <ManifestImage uri={iconUrl} size={20} imageStyle={stylesForIcons.manifestImage} />
    </View>
  )
}
