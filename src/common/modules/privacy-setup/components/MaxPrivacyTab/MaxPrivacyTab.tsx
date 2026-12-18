import React, { useMemo } from 'react'
import { View } from 'react-native'

import type { FeatureFlags } from '@ambire-common/consts/featureFlags'
import { ETHEREUM_CHAIN_ID } from '@ambire-common/consts/networks'
import { findMevProtectionService } from '@ambire-common/libs/mevProtection/mevProtection'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import Button from '@common/components/Button'
import NetworkIcon from '@common/components/NetworkIcon'
import Text from '@common/components/Text'
import { isMobile } from '@common/config/env'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import useTheme from '@common/hooks/useTheme'
import MaxPrivacyExceptions from '@common/modules/privacy-setup/components/MaxPrivacyExceptions'
import NetworkRpcBottomSheet from '@common/modules/privacy-setup/components/NetworkRpcBottomSheet'
import PrivacyIconCircle from '@common/modules/privacy-setup/components/PrivacyIconCircle'
import PrivacyInfoCard, {
  PrivacyInfoItem
} from '@common/modules/privacy-setup/components/PrivacyInfoCard'
import { getRpcConnectionLabel, getRpcType } from '@common/modules/privacy-setup/helpers/rpc'
import { useMaxPrivacyExceptions } from '@common/modules/privacy-setup/hooks/usePrivacyMode'
import useRpcTypeLabels from '@common/modules/privacy-setup/hooks/useRpcTypeLabels'
import getMevProtectionUrlHost from '@common/modules/settings/components/Networks/MevProtection/getMevProtectionUrlHost'
import { selectMaxPrivacy } from '@common/selectors/featureFlags'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import text from '@common/styles/utils/text'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const selectEthereum = (state: AllControllersMappingType['NetworksController']) =>
  state.allNetworks.find(({ chainId }) => chainId === ETHEREUM_CHAIN_ID)
const selectHasOtherNetworksOn = (state: AllControllersMappingType['NetworksController']) =>
  state.allNetworks.some(({ chainId, disabled }) => !disabled && chainId !== ETHEREUM_CHAIN_ID)

// The features each row of what stops working is about: the row goes once they are all exceptions.
// The swap providers go by the row of Swap and Bridge, and the networks by the row of the other
// networks, which goes once one of them is on
const STOPPED_FEATURE_FLAGS: { [id: string]: (keyof FeatureFlags)[] } = {
  discovery: ['tokenAndDefiAutoDiscovery'],
  prices: ['tokenPrices'],
  fees: ['gasTank'],
  safe: ['safeApi'],
  nameService: ['domainsAvatars', 'domainsCcipRead'],
  dappCatalog: ['dappCatalog']
}

/**
 * Explains max privacy: what stops working, and that the RPC of Ethereum still sees the
 * user's data, unless they use their own. So does the MEV protection service, if one is on.
 * While max privacy is on, it also lists what the user turned back on as exceptions.
 */
const MaxPrivacyTab = () => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { state: ethereum } = useController('NetworksController', selectEthereum)
  const { state: maxPrivacy } = useController('FeatureFlagsController', selectMaxPrivacy)
  const { state: hasOtherNetworksOn } = useController('NetworksController', selectHasOtherNetworksOn)
  const exceptions = useMaxPrivacyExceptions()
  const { ref: rpcSheetRef, open: openRpcSheet, close: closeRpcSheet } = useSheetRef()

  const rpcTypeLabels = useRpcTypeLabels()
  const ethereumRpcType = ethereum ? getRpcType(ethereum, ethereum.selectedRpcUrl) : 'ambire'

  // Who can still see the user's data on Ethereum, by who runs its RPC
  const stillShared = useMemo(() => {
    const connectionLabel = ethereum ? getRpcConnectionLabel(ethereum, rpcTypeLabels) : ''
    const byRpcType = {
      ambire: {
        connection: t('Through the Ambire RPC proxy'),
        description: t(
          'It can still see your IP address, accounts, balances and transactions. Use your own RPC to stop this.'
        ),
        buttonText: t('Use your own RPC')
      },
      public: {
        connection: connectionLabel,
        description: t(
          'Whoever runs this public RPC can still see your IP address, accounts, balances and transactions. Use your own RPC to stop this.'
        ),
        buttonText: t('Use your own RPC')
      },
      own: {
        connection: connectionLabel,
        description: t('Only your RPC sees your accounts, balances and transactions.'),
        buttonText: t('Change RPC')
      }
    }

    return byRpcType[ethereumRpcType]
  }, [ethereum, ethereumRpcType, rpcTypeLabels, t])

  // Empty means off. Only the host of a personal URL is shown, as the rest may carry their settings
  const mevProtectionRpcUrl = ethereum?.mevProtectionRpcUrl
  const mevProtectionServiceName = useMemo(() => {
    if (!mevProtectionRpcUrl) return undefined

    return (
      findMevProtectionService(mevProtectionRpcUrl)?.name ??
      getMevProtectionUrlHost(mevProtectionRpcUrl)
    )
  }, [mevProtectionRpcUrl])

  // A secondary button is the color of this card on mobile, so it gets the one it has on web
  const rpcButtonStyle = useMemo(
    () => ({
      ...flexbox.alignSelfStart,
      ...(isMobile ? { backgroundColor: theme.primaryBackground } : {})
    }),
    [theme.primaryBackground]
  )

  const stoppedFeatures = useMemo<PrivacyInfoItem[]>(
    () => [
      {
        id: 'networks',
        icon: 'network',
        title: t('Other networks'),
        description: t('Only Ethereum is on')
      },
      {
        id: 'discovery',
        icon: 'coins',
        title: t('Finding tokens, NFTs and DeFi'),
        description: t('You add tokens yourself')
      },
      {
        id: 'prices',
        icon: 'chart',
        title: t('Some token prices'),
        description: t('Fewer tokens get a price')
      },
      {
        id: 'swap',
        icon: 'swap',
        title: t('Swap and Bridge'),
        description: t('All swap providers are off')
      },
      {
        id: 'fees',
        icon: 'fuel',
        title: t('Gas Tank and fees in tokens'),
        description: t('You pay fees in ETH')
      },
      {
        id: 'safe',
        icon: 'safe',
        title: t('Safe accounts'),
        description: t('No import or sync with other owners')
      },
      {
        id: 'nameService',
        icon: 'user',
        title: t('Name service avatars and offchain names'),
        description: t("No profile pictures, and names stored offchain don't resolve")
      },
      {
        id: 'dappCatalog',
        icon: 'search',
        title: t('App catalog and trending tokens in Explore'),
        description: t('Only the apps you connected to, added or starred are listed')
      }
    ],
    [t]
  )

  // Before max privacy is on, the features and networks that are on aren't exceptions, so all
  // rows stay: they say what turning it on does
  const stillStoppedFeatures = useMemo(() => {
    if (!maxPrivacy) return stoppedFeatures

    return stoppedFeatures.filter(({ id }) => {
      if (id === 'networks') return !hasOtherNetworksOn
      if (id === 'swap') return !exceptions.swapProviderIds.length

      const flags = STOPPED_FEATURE_FLAGS[id]
      return !flags || !flags.every((flag) => exceptions.flags.includes(flag))
    })
  }, [exceptions, hasOtherNetworksOn, maxPrivacy, stoppedFeatures])

  return (
    <View>
      <View style={[flexbox.alignCenter, spacings.mbLg]}>
        <PrivacyIconCircle />
        <Text fontSize={20} weight="semiBold" style={spacings.mbMi}>
          {t('Max privacy')}
        </Text>
        <Text fontSize={14} appearance="secondaryText" style={text.center}>
          {t('Ethereum only. No other network or service until you turn it on.')}
        </Text>
      </View>
      {!!maxPrivacy && <MaxPrivacyExceptions style={spacings.mbLg} />}
      <PrivacyInfoCard
        title={t('What stops working')}
        items={stillStoppedFeatures}
        style={spacings.mbLg}
      />
      <PrivacyInfoCard title={t('Still shared')}>
        <View style={spacings.pvTy}>
          <View style={[flexbox.directionRow, flexbox.alignCenter, spacings.mbTy]}>
            <NetworkIcon id={ETHEREUM_CHAIN_ID.toString()} name="Ethereum" size={28} />
            <View style={[flexbox.flex1, spacings.mlTy]}>
              <Text fontSize={14} weight="medium">
                Ethereum
              </Text>
              <Text fontSize={12} appearance="secondaryText" numberOfLines={1}>
                {stillShared.connection}
              </Text>
            </View>
          </View>
          <Text fontSize={12} appearance="secondaryText" style={spacings.mbSm}>
            {stillShared.description}
          </Text>
          <Button
            type="secondary"
            size="small"
            text={stillShared.buttonText}
            onPress={openRpcSheet}
            hasBottomSpacing={false}
            style={rpcButtonStyle}
            testID="max-privacy-own-rpc-btn"
          />
        </View>
        {!!mevProtectionServiceName && (
          <>
            <View style={{ height: 1, backgroundColor: theme.secondaryBorder }} />
            <View style={spacings.pvTy}>
              <Text fontSize={14} weight="medium">
                {t('MEV protection')}
              </Text>
              <Text fontSize={12} appearance="secondaryText" numberOfLines={1}>
                {mevProtectionServiceName}
              </Text>
              <Text fontSize={12} appearance="secondaryText" style={spacings.mtTy}>
                {t(
                  "Your Ethereum transactions are sent through this service, so it can see them and your IP address. Turn off MEV protection in Ethereum's network settings to stop this."
                )}
              </Text>
            </View>
          </>
        )}
      </PrivacyInfoCard>
      <Text fontSize={12} appearance="secondaryText" style={spacings.mtSm}>
        {t(
          'New features that need other services start off too. Add an exception for what you need, any time.'
        )}
      </Text>
      <NetworkRpcBottomSheet
        sheetRef={rpcSheetRef}
        closeBottomSheet={closeRpcSheet}
        chainId={ETHEREUM_CHAIN_ID}
      />
    </View>
  )
}

export default React.memo(MaxPrivacyTab)
