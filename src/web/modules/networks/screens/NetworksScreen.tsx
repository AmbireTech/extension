import React, { useCallback, useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { LayoutChangeEvent, View } from 'react-native'
import { useSearchParams } from 'react-router-dom'

import AddCircularIcon from '@common/assets/svg/AddCircularIcon'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import Button from '@common/components/Button'
import FooterGlassView from '@common/components/FooterGlassView'
import LayoutWrapper from '@common/components/LayoutWrapper'
import ScrollableWrapper from '@common/components/ScrollableWrapper'
import Search from '@common/components/Search'
import useCompactLayout from '@common/hooks/useCompactLayout'
import useController from '@common/hooks/useController'
import useNavigation from '@common/hooks/useNavigation/useNavigation.web'
import useTheme from '@common/hooks/useTheme'
import useToast from '@common/hooks/useToast'
import { HeaderWithTitle } from '@common/modules/header/components/Header/Header'
import AddNetworkBottomSheet from '@common/modules/networks/components/AddNetworkBottomSheet'
import AllNetworksOption from '@common/modules/networks/components/AllNetworksOption/AllNetworksOption'
import NetworkBottomSheet, {
  NO_BLOCK_EXPLORER_AVAILABLE_TOOLTIP
} from '@common/modules/networks/components/NetworkBottomSheet'
import Networks from '@common/modules/networks/components/Networks'
import { WEB_ROUTES } from '@common/modules/router/constants/common'
import spacings, { SPACING_SM } from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import { openInTab } from '@common/utils/links'
import getExplorerLink from '@common/utils/getExplorerLink'

const NetworksScreen = () => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { addToast } = useToast()
  const { isNarrowWebLayout } = useCompactLayout()
  // Reserves exactly as much scroll space as the floating footer occupies, so the last
  // network in the list is never covered by it (the footer grows taller on narrow side panels).
  const [footerHeight, setFooterHeight] = useState(0)
  const handleFooterLayout = useCallback((event: LayoutChangeEvent) => {
    setFooterHeight(event.nativeEvent.layout.height)
  }, [])

  const { navigate } = useNavigation()
  const {
    state: { account, dashboardNetworkFilter },
    dispatch: selectedAccountDispatch
  } = useController('SelectedAccountController')
  const [settingsChainId, setSettingsChainId] = useState<bigint | string | null>(null)
  const [searchParams] = useSearchParams()
  const [changedNetwork, setChangedNetwork] = useState<undefined | null | bigint | string>(
    undefined
  )

  const {
    ref: settingsBottomSheetRef,
    open: openSettingsBottomSheet,
    close: closeSettingsBottomSheet
  } = useSheetRef()
  const {
    ref: addNetworkBottomSheetRef,
    open: openAddNetworkBottomSheet,
    close: closeAddNetworkBottomSheet
  } = useSheetRef()
  const { control, watch } = useForm({ mode: 'all', defaultValues: { search: '' } })
  const search = watch('search')

  // Navigate back to the dashboard only if `dashboardNetworkFilter` is already set in SelectedAccountControllerState.
  // Otherwise, a race condition occurs, and we navigate to the dashboard faster than `dashboardNetworkFilter` is set,
  // causing the dashboard to display data for the previous `dashboardNetworkFilter` for a brief moment.
  useEffect(() => {
    if (changedNetwork === dashboardNetworkFilter) {
      const prevSearchParams = searchParams.get('prevSearchParams')
      const url = prevSearchParams
        ? `${WEB_ROUTES.dashboard}?${decodeURIComponent(prevSearchParams)}`
        : WEB_ROUTES.dashboard

      navigate(url)
    }
  }, [changedNetwork, dashboardNetworkFilter, searchParams, navigate])

  const handleChangeNetwork = useCallback(
    (chainId: bigint | string | null) => {
      selectedAccountDispatch({
        type: 'method',
        params: { method: 'setDashboardNetworkFilter', args: [chainId] }
      })
      setChangedNetwork(chainId)
    },
    [selectedAccountDispatch, setChangedNetwork]
  )

  const handleOpenSettingsBottomSheet = useCallback(
    (chainId: bigint | string) => {
      setSettingsChainId(chainId)
      openSettingsBottomSheet()
    },
    [openSettingsBottomSheet]
  )

  const handleCloseSettingsBottomSheet = useCallback(() => {
    setSettingsChainId(null)
    closeSettingsBottomSheet()
  }, [closeSettingsBottomSheet])

  const handleOpenAddNetworkBottomSheet = useCallback(() => {
    openAddNetworkBottomSheet()
  }, [openAddNetworkBottomSheet])

  const openBlockExplorer = useCallback(
    async (url?: string) => {
      const accountExplorerLink = getExplorerLink(url, `address/${account?.addr}`)
      if (!accountExplorerLink) {
        addToast(NO_BLOCK_EXPLORER_AVAILABLE_TOOLTIP, {
          type: 'info'
        })
        return
      }

      try {
        await openInTab({ url: accountExplorerLink })
      } catch {
        addToast(t('Failed to open block explorer in a new tab.'), {
          type: 'info'
        })
      }
    },
    [account?.addr, addToast, t]
  )

  return (
    <LayoutWrapper>
      <HeaderWithTitle displayBackButtonIn="always" />
      {/* In a narrow view the footer pads its own bottom edge */}
      <View style={[flexbox.flex1, spacings.pv, spacings.phSm, isNarrowWebLayout && spacings.pb0]}>
        <Search control={control} autoFocus containerStyle={spacings.mbSm} />
        <NetworkBottomSheet
          chainId={settingsChainId}
          sheetRef={settingsBottomSheetRef}
          closeBottomSheet={handleCloseSettingsBottomSheet}
          openBlockExplorer={openBlockExplorer}
        />
        <AddNetworkBottomSheet
          sheetRef={addNetworkBottomSheetRef}
          closeBottomSheet={closeAddNetworkBottomSheet}
        />
        <ScrollableWrapper
          style={
            isNarrowWebLayout
              ? undefined
              : { paddingBottom: footerHeight ? footerHeight + SPACING_SM : 72 }
          }
        >
          <AllNetworksOption onPress={handleChangeNetwork} />
          <Networks
            search={search}
            openBlockExplorer={openBlockExplorer}
            openSettingsBottomSheet={handleOpenSettingsBottomSheet}
            onPress={handleChangeNetwork}
          />
        </ScrollableWrapper>
        <FooterGlassView
          size="sm"
          // In a narrow view the footer sits under the list like on mobile, instead of floating over it
          absolute={!isNarrowWebLayout}
          fullWidth={isNarrowWebLayout}
          innerContainerStyle={isNarrowWebLayout ? spacings.ph0 : undefined}
          onLayout={handleFooterLayout}
        >
          <Button
            text={t('Add new network')}
            size="regular"
            hasBottomSpacing={false}
            style={isNarrowWebLayout ? { width: '100%' } : { minWidth: 174 }}
            childrenPosition="left"
            onPress={handleOpenAddNetworkBottomSheet}
          >
            <AddCircularIcon width={24} height={24} color={theme.onAccent} style={spacings.mrMi} />
          </Button>
        </FooterGlassView>
      </View>
    </LayoutWrapper>
  )
}

export default React.memo(NetworksScreen)
