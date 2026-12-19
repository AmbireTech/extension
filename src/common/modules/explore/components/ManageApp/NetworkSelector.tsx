import React, { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ScrollView, View } from 'react-native'

import { Dapp } from '@ambire-common/interfaces/dapp'
import { Network } from '@ambire-common/interfaces/network'
import CheckCircleIcon from '@common/assets/svg/CheckCircleIcon'
import NetworksIcon from '@common/assets/svg/NetworksIcon'
import SearchIcon from '@common/assets/svg/SearchIcon'
import Input from '@common/components/Input'
import NetworkIcon from '@common/components/NetworkIcon'
import Text from '@common/components/Text'
import useController from '@common/hooks/useController'
import useControllersMiddleware from '@common/hooks/useControllersMiddleware'
import { AnimatedPressable, useCustomHover } from '@common/hooks/useHover'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import { BORDER_RADIUS_INNER_CARD, getPillRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import { sortNetworksByBalance } from '@common/utils/sorting'
import ChevronDownIcon from '@legends/common/assets/svg/ChevronDownIcon'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const NetworkOption = ({
  onSelectNetwork,
  network,
  isSelectedNetwork
}: {
  onSelectNetwork: (chainId: bigint) => void
  network: Network
  isSelectedNetwork: boolean
}) => {
  const { theme } = useTheme()
  const [bindAnim, animStyle] = useCustomHover({
    property: 'backgroundColor',
    values: {
      from: theme.secondaryBackground,
      to: theme.primaryBackground
    }
  })

  return (
    <AnimatedPressable
      {...bindAnim}
      style={[
        flexbox.directionRow,
        flexbox.alignCenter,
        flexbox.justifySpaceBetween,
        spacings.ph,
        spacings.pvSm,
        animStyle,
        {
          borderRadius: BORDER_RADIUS_INNER_CARD
        }
      ]}
      onPress={() => {
        onSelectNetwork(network.chainId)
      }}
    >
      <View style={flexbox.directionRow}>
        <NetworkIcon id={network.chainId.toString()} size={20} />
        <Text fontSize={14} weight="medium" style={[spacings.mlSm, spacings.mrTy]}>
          {network.name}
        </Text>
      </View>
      {isSelectedNetwork && (
        <CheckCircleIcon width={16} height={16} color={theme.successDecorative} />
      )}
    </AnimatedPressable>
  )
}

const selectNetworks = (state: AllControllersMappingType['NetworksController']) => state.networks

const NetworkSelector = ({
  dapp,
  isAbove = false,
  isExpanded,
  setIsExpanded
}: {
  dapp: Dapp
  isAbove?: boolean
  isExpanded: boolean
  setIsExpanded: React.Dispatch<React.SetStateAction<boolean>>
}) => {
  const { dispatch } = useControllersMiddleware()

  const { state: networks } = useController('NetworksController', selectNetworks)
  const { state: balancePerNetwork } = useController(
    'SelectedAccountController',
    (state) => state.portfolio.balancePerNetwork
  )
  const { theme } = useTheme()
  const { t } = useTranslation()

  const [search, setSearch] = useState('')

  const networkData = networks.filter((n) => Number(n.chainId) === dapp.chainId)[0]

  const filteredNetworks = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return sortNetworksByBalance(networks, balancePerNetwork)
    return sortNetworksByBalance(
      networks.filter((n) => n.name.toLowerCase().includes(term)),
      balancePerNetwork
    )
  }, [networks, search])

  const [bindAnim, animStyle] = useCustomHover({
    property: 'backgroundColor',
    values: {
      from: theme.secondaryBackground,
      to: theme.primaryBackground
    }
  })

  const onSelectNetwork = useCallback(
    (chainId: bigint) => {
      dispatch({
        type: 'CHANGE_CURRENT_DAPP_NETWORK',
        params: {
          id: dapp.id,
          chainId: Number(chainId)
        }
      })
      setSearch('')
      setIsExpanded(false)
    },
    [dispatch, dapp.id, setIsExpanded, setSearch]
  )

  const networkList = (
    // I've been unable to animate the maxHeight of the container without causing
    // jittering of the other elements on Firefox.
    <ScrollView style={{ maxHeight: isExpanded ? 280 : 0 }}>
      {filteredNetworks.map((network) => (
        <NetworkOption
          onSelectNetwork={onSelectNetwork}
          key={network.chainId}
          network={network}
          isSelectedNetwork={dapp.chainId === Number(network.chainId)}
        />
      ))}
    </ScrollView>
  )

  const searchInput = isExpanded && (
    <Input
      containerStyle={spacings.mvMi}
      // A filled grey pill, like the search field
      borderless
      inputWrapperStyle={{
        borderRadius: getPillRadius(40),
        height: 40,
        // Matches the dropdown's `minWidth: 216` in ManageCurrentlyConnectedApp.web.tsx,
        // minus its horizontal padding (`spacings.phTy` = 8 on each side)
        width: 200,
        backgroundColor: theme.fill
      }}
      leftIcon={() => <SearchIcon color={theme.secondaryText} />}
      leftIconStyle={spacings.pl}
      inputStyle={spacings.plTy}
      placeholder={t('Search network...')}
      value={search}
      onChangeText={setSearch}
      autoFocus
    />
  )

  return (
    // Shrinks with the menu when the screen is too short, so the network list scrolls instead
    <View style={{ flexShrink: 1, minHeight: 0 }}>
      {isAbove && networkList}
      {isAbove && searchInput}
      <AnimatedPressable
        {...bindAnim}
        style={[
          flexbox.directionRow,
          flexbox.alignCenter,
          flexbox.justifySpaceBetween,
          spacings.ph,
          spacings.pvSm,
          animStyle,
          { borderRadius: BORDER_RADIUS_INNER_CARD }
        ]}
        onPress={() => {
          if (isExpanded) setSearch('')
          setIsExpanded((prev) => !prev)
        }}
      >
        <View style={flexbox.directionRow}>
          {networkData ? (
            <NetworkIcon
              id={networkData.chainId.toString()}
              size={20}
              // Force a re-render of the NetworkIcon when the chainId changes to update the icon accordingly
              key={networkData.chainId.toString()}
            />
          ) : (
            <NetworksIcon width={20} height={20} />
          )}
          <Text fontSize={14} weight="medium" style={spacings.mlTy}>
            {networkData?.name || t('Unknown Network')}
          </Text>
        </View>
        <ChevronDownIcon
          width={16}
          height={16}
          color={theme.iconPrimary}
          style={{
            transform: [{ rotate: isExpanded ? '180deg' : '0deg' }]
          }}
        />
      </AnimatedPressable>
      {!isAbove && searchInput}
      {!isAbove && networkList}
    </View>
  )
}

export default NetworkSelector
