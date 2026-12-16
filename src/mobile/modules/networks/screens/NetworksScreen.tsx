import React, { useCallback, useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { View } from 'react-native'
import { useSearchParams } from 'react-router-dom'

import AddCircularIcon from '@common/assets/svg/AddCircularIcon'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import Button from '@common/components/Button'
import FooterGlassView from '@common/components/FooterGlassView'
import LayoutWrapper from '@common/components/LayoutWrapper'
import ScrollableWrapper from '@common/components/ScrollableWrapper'
import Search from '@common/components/Search'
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
import { playHaptic } from '@common/services/haptics'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import { openInTab } from '@common/utils/links'
import getExplorerLink from '@common/utils/getExplorerLink'

const NetworksScreen = () => {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { addToast } = useToast()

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
      if (chainId !== dashboardNetworkFilter) playHaptic('selection')
      selectedAccountDispatch({
        type: 'method',
        params: { method: 'setDashboardNetworkFilter', args: [chainId] }
      })
      setChangedNetwork(chainId)
    },
    [dashboardNetworkFilter, selectedAccountDispatch, setChangedNetwork]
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
      <View style={[flexbox.flex1, spacings.phSm]}>
        <Search control={control} containerStyle={spacings.mbSm} />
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
        <ScrollableWrapper>
          <AllNetworksOption onPress={handleChangeNetwork} />
          <Networks
            search={search}
            openBlockExplorer={openBlockExplorer}
            openSettingsBottomSheet={handleOpenSettingsBottomSheet}
            onPress={handleChangeNetwork}
          />
        </ScrollableWrapper>
        <FooterGlassView size="sm">
          <Button
            text={t('Add new network')}
            hasBottomSpacing={false}
            style={spacings.mtSm}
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
