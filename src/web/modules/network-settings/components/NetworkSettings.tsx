import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { ScrollView, View } from 'react-native'

import AddIcon from '@common/assets/svg/AddIcon'
import ChainlistIcon from '@common/assets/svg/ChainlistIcon'
import BottomSheet from '@common/components/BottomSheet'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import Button from '@common/components/Button'
import NetworkAvailableFeatures from '@common/components/NetworkAvailableFeatures'
import NetworkDetails from '@common/components/NetworkDetails'
import ScrollableWrapper from '@common/components/ScrollableWrapper'
import Search from '@common/components/Search'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import { ScrollContainerContext } from '@common/contexts/scrollContainerContext'
import useController from '@common/hooks/useController'
import useRoute from '@common/hooks/useRoute'
import { ROUTES } from '@common/modules/router/constants/common'
import BatchingControlOption from '@common/modules/settings/components/BatchingControlOption'
import { isBatchingVisible } from '@common/modules/settings/constants/settingsItems'
import Network from '@common/modules/settings/components/Networks/Network'
import NetworkForm from '@common/modules/settings/components/Networks/NetworkForm'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import text from '@common/styles/utils/text'
import { openInTab } from '@common/utils/links'
import { PortalHost } from '@gorhom/portal'
import { SettingsRoutesContext } from '@web/modules/settings/contexts/SettingsRoutesContext'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const FOOTER_HOST_NAME = 'add-network-footer'

const selectAllNetworks = (state: AllControllersMappingType['NetworksController']) =>
  state.allNetworks

const NetworksSettings = () => {
  const { t } = useTranslation()
  const { search: searchParams, pathname } = useRoute()
  const { control, watch } = useForm({ defaultValues: { search: '' } })
  const { ref: sheetRef, open: openBottomSheet, close: closeBottomSheet } = useSheetRef()
  const { state: allNetworks } = useController('NetworksController', selectAllNetworks)
  const {
    state: { providers }
  } = useController('ProvidersController')

  const { setCurrentSettingsPage } = useContext(SettingsRoutesContext)
  const detailsScrollRef = useRef<ScrollView>(null)
  const [selectedChainId, setSelectedChainId] = useState(() => {
    const parsedSearchParams = new URLSearchParams(searchParams)
    if (parsedSearchParams.has('chainId'))
      return BigInt(parsedSearchParams.get('chainId') as string)

    return undefined
  })

  const shouldOpenBottomSheet = useMemo(() => {
    const parsedSearchParams = new URLSearchParams(searchParams)

    return parsedSearchParams.has('addNetwork')
  }, [searchParams])

  const selectedNetwork = useMemo(
    () => allNetworks.find((n) => n.chainId === selectedChainId),
    [allNetworks, selectedChainId]
  )

  const selectedNetworkProvider = useMemo(() => {
    if (!selectedNetwork) return undefined

    return providers[selectedNetwork.chainId.toString()]
  }, [providers, selectedNetwork])

  const search = watch('search')

  const isInitialConfig = useMemo(
    () => pathname?.includes(ROUTES.networksConfiguration),
    [pathname]
  )

  useEffect(() => {
    setCurrentSettingsPage('networks')
  }, [setCurrentSettingsPage])

  const filteredNetworkBySearch = useMemo(
    () =>
      allNetworks.filter((network) => network.name.toLowerCase().includes(search.toLowerCase())),
    [allNetworks, search]
  )

  const filteredEnabledNetworks = useMemo(
    () => filteredNetworkBySearch.filter((network) => !network.disabled),
    [filteredNetworkBySearch]
  )

  const filteredDisabledNetworks = useMemo(
    () => filteredNetworkBySearch.filter((network) => network.disabled),
    [filteredNetworkBySearch]
  )

  const handleSelectNetwork = useCallback((chainId: bigint) => {
    setSelectedChainId(chainId)
  }, [])

  const navigateToChainlist = useCallback(async () => {
    await openInTab({ url: 'https://chainlist.org/' })
  }, [])

  return (
    <>
      <View style={[flexbox.directionRow, flexbox.flex1]}>
        <View style={[{ flex: 1 }]}>
          <Search
            placeholder={t('Search for network')}
            control={control}
            containerStyle={spacings.mb}
            autoFocus
          />
          <ScrollableWrapper contentContainerStyle={{ flexGrow: 1 }}>
            {filteredNetworkBySearch.length > 0 ? (
              <>
                {filteredEnabledNetworks.length > 0 && (
                  <View style={spacings.mb}>
                    {filteredEnabledNetworks.map((network) => (
                      <Network
                        key={network.chainId.toString()}
                        network={network}
                        selectedChainId={selectedChainId}
                        handleSelectNetwork={handleSelectNetwork}
                      />
                    ))}
                  </View>
                )}
                {filteredDisabledNetworks.length > 0 && (
                  <>
                    <Text weight="medium" fontSize={16} style={[spacings.mbTy]}>
                      {t('Disabled networks')}
                    </Text>

                    {filteredDisabledNetworks.map((network) => (
                      <Network
                        key={network.chainId.toString()}
                        network={network}
                        selectedChainId={selectedChainId}
                        handleSelectNetwork={handleSelectNetwork}
                      />
                    ))}
                  </>
                )}
              </>
            ) : (
              <View style={[flexbox.flex1, flexbox.alignCenter, flexbox.justifyCenter]}>
                <Text weight="regular" fontSize={14} style={[text.center]}>
                  {t('No networks found.')}
                </Text>
                <Text weight="regular" fontSize={14} style={[text.center]}>
                  {t('Try searching for a different network.')}
                </Text>
              </View>
            )}
          </ScrollableWrapper>
          <View style={spacings.pt}>
            {!isInitialConfig && (
              <Button
                type="primary"
                size="small"
                text={t('Add network from Chainlist')}
                testID="add-network-from-chainlist"
                onPress={navigateToChainlist}
                style={{ height: 48, ...spacings.mbTy }}
                childrenPosition="left"
              >
                <ChainlistIcon width={24} height={24} style={spacings.mrTy} />
              </Button>
            )}
            <Button
              type="secondary"
              size="small"
              text={t('Add network manually')}
              testID="add-network-manually"
              onPress={openBottomSheet as any}
              hasBottomSpacing={false}
              style={{ height: 48 }}
              childrenPosition="left"
            >
              <AddIcon style={spacings.mrTy} />
            </Button>
          </View>
        </View>

        <View style={[{ flex: 1.75 }, spacings.mlLg]}>
          <ScrollableWrapper wrapperRef={detailsScrollRef} contentContainerStyle={{ flexGrow: 1 }}>
            <ScrollContainerContext.Provider value={detailsScrollRef}>
              <View style={spacings.mb}>
                <NetworkDetails
                  name={selectedNetwork?.name || '-'}
                  chainId={selectedNetwork?.chainId || '-'}
                  rpcUrls={selectedNetwork?.rpcUrls || ['-']}
                  selectedRpcUrl={selectedNetwork?.selectedRpcUrl || '-'}
                  nativeAssetSymbol={selectedNetwork?.nativeAssetSymbol || '-'}
                  nativeAssetName={selectedNetwork?.nativeAssetName || '-'}
                  explorerUrl={selectedNetwork?.explorerUrl || '-'}
                  batchMaxCount={
                    selectedNetwork && !selectedNetwork.disabled
                      ? selectedNetworkProvider?.batchMaxCount
                      : '-'
                  }
                  allowRemoveNetwork
                />
              </View>
              {!!selectedNetwork && !!selectedChainId && (
                <NetworkAvailableFeatures
                  features={selectedNetwork.features}
                  chainId={selectedChainId}
                />
              )}
              {isBatchingVisible() && (
                <View style={spacings.mtXl}>
                  <BatchingControlOption />
                </View>
              )}
            </ScrollContainerContext.Provider>
          </ScrollableWrapper>
        </View>
      </View>
      <BottomSheet
        id="add-new-network"
        sheetRef={sheetRef}
        closeBottomSheet={closeBottomSheet}
        scrollViewProps={{
          scrollEnabled: false,
          contentContainerStyle: { flex: 1 }
        }}
        containerInnerWrapperStyles={{ flex: 1 }}
        style={{ ...spacings.ph0, ...spacings.pv0, overflow: 'hidden', maxWidth: 880 }}
        autoOpen={shouldOpenBottomSheet}
        // The form's buttons portal into it, so they stay in view while the form scrolls
        FooterComponent={<PortalHost name={FOOTER_HOST_NAME} />}
      >
        <NetworkForm
          onCancel={closeBottomSheet}
          onSaved={closeBottomSheet}
          footerHostName={FOOTER_HOST_NAME}
        />
      </BottomSheet>
    </>
  )
}

export default React.memo(NetworksSettings)
