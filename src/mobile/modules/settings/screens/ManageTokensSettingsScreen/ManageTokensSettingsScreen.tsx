import React, { useCallback, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { View } from 'react-native'

import { Network } from '@ambire-common/interfaces/network'
import AddCircularIcon from '@common/assets/svg/AddCircularIcon'
import NetworksIcon from '@common/assets/svg/NetworksIcon'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import Button from '@common/components/Button'
import NetworkIcon from '@common/components/NetworkIcon'
import ScrollableWrapper from '@common/components/ScrollableWrapper'
import Search from '@common/components/Search'
import Select from '@common/components/Select'
import { SelectValue } from '@common/components/Select/types'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import useTheme from '@common/hooks/useTheme'
import AddNftBottomSheet from '@common/modules/settings/components/AddNftBottomSheet'
import AddTokenBottomSheet from '@common/modules/settings/components/AddTokenBottomSheet'
import AssetTabs, { AssetTab } from '@common/modules/settings/components/AssetTabs'
import { ASSET_COPY } from '@common/modules/settings/constants/assetCopy'
import { CollectionResult, TokenResult } from '@ambire-common/libs/portfolio/interfaces'
import useManageAssets, {
  ALL_NETWORKS_FILTER
} from '@common/modules/settings/hooks/useManageAssets'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import text from '@common/styles/utils/text'
import {
  MobileLayoutContainer,
  MobileLayoutWrapperMainContent
} from '@mobile/components/MobileLayoutWrapper'

import AssetSection from './AssetSection'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const selectNetworks = (state: AllControllersMappingType['NetworksController']) => state.networks

const FILTERS_HEIGHT = 40

const ManageTokensSettingsScreen = () => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const {
    ref: addTokenBottomSheetRef,
    open: openAddTokenBottomSheet,
    close: closeAddTokenBottomSheet
  } = useSheetRef()
  const {
    ref: addNftBottomSheetRef,
    open: openAddNftBottomSheet,
    close: closeAddNftBottomSheet
  } = useSheetRef()
  const { state: networks } = useController('NetworksController', selectNetworks)
  const { control, watch } = useForm({ mode: 'all', defaultValues: { search: '' } })
  const [networkFilter, setNetworkFilter] = useState(ALL_NETWORKS_FILTER)
  const [activeTab, setActiveTab] = useState<AssetTab>('tokens')
  const search = watch('search')
  const {
    customAssets: customTokens,
    hiddenAssets: hiddenTokens,
    isLoading
  } = useManageAssets<TokenResult>({ search, networkFilter, standard: 'ERC20' })
  const {
    customAssets: customCollections,
    hiddenAssets: hiddenCollections,
    isLoading: areNftsLoading
  } = useManageAssets<CollectionResult>({ search, networkFilter, standard: 'ERC721' })
  const isNftsTab = activeTab === 'nfts'
  const copy = ASSET_COPY[isNftsTab ? 'ERC721' : 'ERC20']

  const allNetworksOption: SelectValue = useMemo(
    () => ({
      value: ALL_NETWORKS_FILTER,
      label: (
        <Text weight="medium" fontSize={12} numberOfLines={1}>
          {t('All networks')}
        </Text>
      ),
      icon: <NetworksIcon width={24} height={24} />
    }),
    [t]
  )

  const networksOptions: SelectValue[] = useMemo(
    () => [
      allNetworksOption,
      ...networks.map((network: Network) => ({
        value: network.name,
        label: (
          <Text weight="medium" fontSize={12} numberOfLines={1}>
            {network.name}
          </Text>
        ),
        icon: (
          <NetworkIcon size={24} key={network.chainId.toString()} id={network.chainId.toString()} />
        )
      }))
    ],
    [allNetworksOption, networks]
  )

  const setNetworkFilterValue = useCallback(({ value }: SelectValue) => {
    if (typeof value !== 'string') return

    setNetworkFilter(value)
  }, [])

  const clearNetworkFilter = useCallback(() => setNetworkFilter(ALL_NETWORKS_FILTER), [])

  const hasNoTokens = !isLoading && !customTokens.length && !hiddenTokens.length
  const hasNoNfts = !areNftsLoading && !customCollections.length && !hiddenCollections.length

  return (
    <MobileLayoutContainer
      footer={
        <Button
          testID={isNftsTab ? 'add-custom-nft-button' : 'add-custom-token-button'}
          text={t(copy.addButton)}
          size="regular"
          onPress={(isNftsTab ? openAddNftBottomSheet : openAddTokenBottomSheet) as any}
          childrenPosition="left"
          hasBottomSpacing={false}
          style={{ ...flexbox.alignSelfCenter, width: '100%' }}
        >
          <AddCircularIcon width={24} height={24} color={theme.onAccent} style={spacings.mrTy} />
        </Button>
      }
    >
      <MobileLayoutWrapperMainContent withBackButton title={t('Custom and hidden assets')}>
        <AssetTabs activeTab={activeTab} setActiveTab={setActiveTab} />
        <Search
          testID={isNftsTab ? 'search-nfts-input' : 'search-tokens-input'}
          placeholder={t(copy.searchPlaceholder)}
          control={control}
          height={FILTERS_HEIGHT}
          containerStyle={spacings.mbTy}
        />
        <View style={[flexbox.directionRow, flexbox.alignCenter, spacings.mbSm]}>
          <Select
            setValue={setNetworkFilterValue}
            options={networksOptions}
            value={
              networksOptions.find((option) => option.value === networkFilter) ?? allNetworksOption
            }
            clearValue={clearNetworkFilter}
            withClearButton={networkFilter !== ALL_NETWORKS_FILTER}
            size="sm"
            menuOptionHeight={38}
            menuProps={{ width: 200 }}
            containerStyle={{ flexShrink: 1, marginBottom: 0 }}
            selectBorderWrapperStyle={{ borderRadius: FILTERS_HEIGHT + 2 }}
            selectStyle={{
              borderRadius: FILTERS_HEIGHT + 2,
              height: FILTERS_HEIGHT,
              ...spacings.prSm,
              // Matches the search input's left icon inset, so both icons align
              ...spacings.plSm,
              backgroundColor: theme.secondaryBackground
            }}
            bottomSheetTitle={t('Select network')}
          />
        </View>
        <ScrollableWrapper style={flexbox.flex1}>
          {!isNftsTab && (isLoading || !!customTokens.length) && (
            <AssetSection
              standard="ERC20"
              variant="custom"
              isLoading={isLoading}
              data={customTokens}
            />
          )}
          {!isNftsTab && (isLoading || !!hiddenTokens.length) && (
            <AssetSection
              standard="ERC20"
              variant="hidden"
              isLoading={isLoading}
              data={hiddenTokens}
            />
          )}
          {isNftsTab && (areNftsLoading || !!customCollections.length) && (
            <AssetSection
              standard="ERC721"
              variant="custom"
              isLoading={areNftsLoading}
              data={customCollections}
            />
          )}
          {isNftsTab && (areNftsLoading || !!hiddenCollections.length) && (
            <AssetSection
              standard="ERC721"
              variant="hidden"
              isLoading={areNftsLoading}
              data={hiddenCollections}
            />
          )}
          {!isNftsTab && hasNoTokens && (
            <Text
              testID="you-dont-have-any-text"
              appearance="secondaryText"
              fontSize={14}
              style={[spacings.pvXl, text.center]}
            >
              {search || networkFilter !== ALL_NETWORKS_FILTER
                ? t('No custom or hidden tokens found')
                : t("You don't have any custom or hidden tokens")}
            </Text>
          )}
          {isNftsTab && hasNoNfts && (
            <Text
              testID="you-dont-have-any-text"
              appearance="secondaryText"
              fontSize={14}
              style={[spacings.pvXl, text.center]}
            >
              {search || networkFilter !== ALL_NETWORKS_FILTER
                ? t('No custom or hidden NFTs found')
                : t("You don't have any custom or hidden NFTs")}
            </Text>
          )}
        </ScrollableWrapper>
        <AddTokenBottomSheet
          sheetRef={addTokenBottomSheetRef}
          handleClose={closeAddTokenBottomSheet}
        />
        <AddNftBottomSheet sheetRef={addNftBottomSheetRef} handleClose={closeAddNftBottomSheet} />
      </MobileLayoutWrapperMainContent>
    </MobileLayoutContainer>
  )
}

export default React.memo(ManageTokensSettingsScreen)
