import React, { FC, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { View } from 'react-native'

import PlusCircleIcon from '@common/assets/svg/PlusCircleIcon'
import NetworksIcon from '@common/assets/svg/NetworksIcon'
import Button from '@common/components/Button'
import { createGlobalTooltipDataSet } from '@common/components/GlobalTooltip'
import NetworkIcon from '@common/components/NetworkIcon'
import Search from '@common/components/Search'
import Select from '@common/components/Select'
import { SelectValue } from '@common/components/Select/types'
import Text from '@common/components/Text'
import useController from '@common/hooks/useController'
import { AssetTab } from '@common/modules/settings/components/AssetTabs'
import { ASSET_COPY } from '@common/modules/settings/constants/assetCopy'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const selectNetworks = (state: AllControllersMappingType['NetworksController']) => state.networks
const selectSelectedType = (state: AllControllersMappingType['SelectedAccountController']) =>
  state.selectedType

type Props = {
  control: any
  networkFilter: string
  setNetworkFilterValue: (value: SelectValue) => void
  activeTab: AssetTab
  openAddAssetBottomSheet: () => void
}

const ALL_NETWORKS_OPTION = {
  value: 'all',
  label: (
    <Text weight="medium" fontSize={14}>
      All networks
    </Text>
  ),
  icon: (
    <View style={spacings.phMi}>
      <NetworksIcon width={24} height={24} />
    </View>
  )
}

const Filters: FC<Props> = ({
  control,
  networkFilter,
  setNetworkFilterValue,
  activeTab,
  openAddAssetBottomSheet
}) => {
  const { t } = useTranslation()
  const { state: networks } = useController('NetworksController', selectNetworks)
  const { state: selectedType } = useController('SelectedAccountController', selectSelectedType)
  // Adding checks the asset against an address, which a Privacy Pools account doesn't have
  const isAddDisabled = selectedType === 'privacyPools'
  const isNftsTab = activeTab === 'nfts'
  const copy = ASSET_COPY[isNftsTab ? 'ERC721' : 'ERC20']
  const networksOptions: SelectValue[] = useMemo(
    () => [
      ALL_NETWORKS_OPTION,
      ...networks.map((n) => ({
        value: n.name,
        label: (
          <Text weight="medium" fontSize={14}>
            {n.name}
          </Text>
        ),
        icon: <NetworkIcon key={n.chainId.toString()} id={n.chainId.toString()} />
      }))
    ],
    [networks]
  )

  return (
    <View
      style={[flexbox.directionRow, flexbox.alignEnd, flexbox.justifySpaceBetween, spacings.mb]}
    >
      <View style={[flexbox.directionRow, flexbox.alignCenter, flexbox.flex1]}>
        <Search
          containerStyle={{
            // Takes the room the select and the button leave, so the row fits the settings card
            ...flexbox.flex1,
            minWidth: 280,
            ...spacings.mrTy
          }}
          placeholder={t(copy.searchPlaceholder)}
          control={control}
          height={48}
        />
        <Select
          options={networksOptions}
          value={
            networkFilter
              ? networksOptions.filter((opt) => opt.value === networkFilter)[0]
              : ALL_NETWORKS_OPTION
          }
          setValue={setNetworkFilterValue}
          containerStyle={{ width: 260, marginBottom: 0, ...spacings.mrTy }}
        />
      </View>
      <View
        dataSet={
          isAddDisabled
            ? createGlobalTooltipDataSet({
                id: 'add-custom-asset-disabled',
                content: t('Not available for private accounts.')
              })
            : undefined
        }
      >
        <Button
          testID={isNftsTab ? 'add-custom-nft-button' : 'add-custom-token-button'}
          childrenPosition="left"
          size="smaller"
          style={[spacings.phSm, { height: 40 }]}
          textStyle={{ fontSize: 12 }}
          text={t(copy.addButton)}
          onPress={openAddAssetBottomSheet}
          disabled={isAddDisabled}
          hasBottomSpacing={false}
        >
          <PlusCircleIcon width={20} height={20} />
        </Button>
      </View>
    </View>
  )
}

export default React.memo(Filters)
