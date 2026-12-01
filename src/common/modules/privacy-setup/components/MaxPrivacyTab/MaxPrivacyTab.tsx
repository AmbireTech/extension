import React, { useMemo } from 'react'
import { View } from 'react-native'

import { ETHEREUM_CHAIN_ID } from '@ambire-common/consts/networks'
import PrivacyIcon from '@common/assets/svg/PrivacyIcon'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import Button from '@common/components/Button'
import NetworkIcon from '@common/components/NetworkIcon'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import useTheme from '@common/hooks/useTheme'
import NetworkRpcBottomSheet from '@common/modules/privacy-setup/components/NetworkRpcBottomSheet'
import PrivacyInfoCard from '@common/modules/privacy-setup/components/PrivacyInfoCard'
import { getReadableRpcUrl, getRpcType } from '@common/modules/privacy-setup/helpers/rpc'
import useRpcTypeLabels from '@common/modules/privacy-setup/hooks/useRpcTypeLabels'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import text from '@common/styles/utils/text'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const ICON_WRAPPER_SIZE = 56

const selectEthereum = (state: AllControllersMappingType['NetworksController']) =>
  state.allNetworks.find(({ chainId }) => chainId === ETHEREUM_CHAIN_ID)

/**
 * Explains max privacy: what stops working, and that the RPC of Ethereum still sees the
 * user's data, unless they use their own
 */
const MaxPrivacyTab = () => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { state: ethereum } = useController('NetworksController', selectEthereum)
  const { ref: rpcSheetRef, open: openRpcSheet, close: closeRpcSheet } = useSheetRef()

  const rpcTypeLabels = useRpcTypeLabels()
  const ethereumRpcType = ethereum ? getRpcType(ethereum, ethereum.selectedRpcUrl) : 'ambire'

  // Who can still see the user's data on Ethereum, by who runs its RPC
  const stillShared = useMemo(() => {
    const rpcUrl = ethereum ? getReadableRpcUrl(ethereum.selectedRpcUrl) : ''
    const byRpcType = {
      ambire: {
        connection: t('Through the Ambire RPC proxy'),
        description: t(
          'It can still see your IP address, accounts, balances and transactions. Use your own RPC to stop this.'
        ),
        buttonText: t('Use your own RPC')
      },
      public: {
        connection: `${rpcTypeLabels.public} · ${rpcUrl}`,
        description: t(
          'Whoever runs this public RPC can still see your IP address, accounts, balances and transactions. Use your own RPC to stop this.'
        ),
        buttonText: t('Use your own RPC')
      },
      own: {
        connection: `${rpcTypeLabels.own} · ${rpcUrl}`,
        description: t('Only your RPC sees your accounts, balances and transactions.'),
        buttonText: t('Change RPC')
      }
    }

    return byRpcType[ethereumRpcType]
  }, [ethereum, ethereumRpcType, rpcTypeLabels, t])

  const stoppedFeatures = useMemo(
    () => [
      { id: 'networks', title: t('Other networks'), description: t('Only Ethereum is on') },
      {
        id: 'discovery',
        title: t('Finding tokens, NFTs and DeFi'),
        description: t('You add tokens yourself')
      },
      { id: 'prices', title: t('Some token prices'), description: t('Fewer tokens get a price') },
      {
        id: 'swap',
        title: t('Swap and Bridge'),
        description: t('All swap providers are off')
      },
      {
        id: 'fees',
        title: t('Gas Tank and fees in tokens'),
        description: t('You pay fees in ETH')
      },
      {
        id: 'safe',
        title: t('Safe accounts'),
        description: t('No import or sync with other owners')
      }
    ],
    [t]
  )

  return (
    <View>
      <View style={[flexbox.alignCenter, spacings.mbLg]}>
        <View
          style={[
            flexbox.center,
            spacings.mbSm,
            {
              width: ICON_WRAPPER_SIZE,
              height: ICON_WRAPPER_SIZE,
              borderRadius: ICON_WRAPPER_SIZE / 2,
              backgroundColor: theme.secondaryBackground
            }
          ]}
        >
          <PrivacyIcon width={28} height={28} color={theme.primary} />
        </View>
        <Text fontSize={20} weight="semiBold" style={spacings.mbMi}>
          {t('Max privacy')}
        </Text>
        <Text fontSize={14} appearance="secondaryText" style={text.center}>
          {t('Ethereum only. No other network or service until you turn it on.')}
        </Text>
      </View>
      <PrivacyInfoCard
        title={t('What stops working')}
        items={stoppedFeatures}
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
            style={flexbox.alignSelfStart}
            testID="max-privacy-own-rpc-btn"
          />
        </View>
      </PrivacyInfoCard>
      <Text fontSize={12} appearance="secondaryText" style={spacings.mtSm}>
        {t(
          'New features that need other services start off too. Turn on what you need in Custom, any time.'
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
