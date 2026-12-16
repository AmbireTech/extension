import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { View } from 'react-native'

import { Account as AccountType } from '@ambire-common/interfaces/account'
import AddCircularIcon from '@common/assets/svg/AddCircularIcon'
import SettingsIcon from '@common/assets/svg/SettingsIcon'
import SyncIcon from '@common/assets/svg/SyncIcon'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import Button from '@common/components/Button'
import HeaderButton, { getHeaderIconStrokeWidth } from '@common/components/HeaderButton'
import ScrollableWrapper, { WRAPPER_TYPES } from '@common/components/ScrollableWrapper'
import Search from '@common/components/Search'
import Text from '@common/components/Text'
import { isWeb } from '@common/config/env'
import useAccountsList from '@common/hooks/useAccountsList'
import useController from '@common/hooks/useController'
import useNavigation from '@common/hooks/useNavigation'
import useRoute from '@common/hooks/useRoute'
import useTheme from '@common/hooks/useTheme'
import Account from '@common/modules/account-select/components/Account'
import AddAccount from '@common/modules/account-select/components/AddAccount'
import SyncBottomSheet from '@common/modules/app-data-sync/components/SyncBottomSheet'
import DashboardSkeleton from '@common/modules/dashboard/components/Skeleton'
import { HeaderWithTitle } from '@common/modules/header/components/Header/Header'
import { ROUTES, WEB_ROUTES } from '@common/modules/router/constants/common'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import { MobileLayoutContainer } from '@mobile/components/MobileLayoutWrapper'
import ExportToExtensionSheet from '@mobile/modules/app-data-sync/components/ExportToExtensionSheet'

import getStyles from './styles'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const extractTriggerAddAccountSheetParam = (search: string | undefined): boolean | null => {
  if (!search) return null

  const params = new URLSearchParams(search)
  const addAccount = params.get('triggerAddAccountBottomSheet')

  // Remove the addAccount parameter
  if (addAccount) {
    params.delete('triggerAddAccountBottomSheet')
    const updatedSearch = params.toString()

    if (isWeb) {
      // Updated URL back into the app, handle it here.
      window.history.replaceState(null, '', `?${updatedSearch}`)
    }

    return addAccount === 'true'
  }

  return null
}

const ACCOUNT_OPTIONS = { markSelected: true }

const selectAccount = (state: AllControllersMappingType['SelectedAccountController']) =>
  state.account

const AccountSelectScreen = () => {
  const { styles, theme } = useTheme(getStyles)
  const flatlistRef = useRef(null)
  const {
    accounts,
    control,
    debouncedSearch,
    keyExtractor,
    getItemLayout,
    onAccountExtraHeightChange,
    onListContentSizeChange,
    onListLayout,
    onListTouchStart,
    initialScrollIndex,
    shouldDisplayAccounts,
    isReadyToRender
  } = useAccountsList({ flatlistRef })
  const { search: routeParams } = useRoute()
  const { navigate } = useNavigation()
  const { state: account } = useController('SelectedAccountController', selectAccount)
  const { ref: sheetRef, open: openBottomSheet, close: closeBottomSheet } = useSheetRef()
  const {
    ref: syncSheetRef,
    open: openSyncBottomSheet,
    close: closeSyncBottomSheet
  } = useSheetRef()
  const { ref: exportSheetRef, open: openExportSheet, close: closeExportSheet } = useSheetRef()
  const { t } = useTranslation()
  const accountsContainerRef = useRef(null)
  const [pendingToBeSetSelectedAccount, setPendingToBeSetSelectedAccount] = useState('')

  const shouldTriggerAddAccountSheetFromSearch = useMemo(
    () => extractTriggerAddAccountSheetParam(routeParams),
    [routeParams]
  )

  useEffect(() => {
    if (!shouldTriggerAddAccountSheetFromSearch) return

    // Added a 100ms in order to open the bottom sheet.
    const timeoutId = setTimeout(() => openBottomSheet(), 100)

    return () => clearTimeout(timeoutId)
  }, [openBottomSheet, shouldTriggerAddAccountSheetFromSearch])

  const onAccountSelect = useCallback(
    (addr: AccountType['addr']) => setPendingToBeSetSelectedAccount(addr),
    []
  )

  const renderItem = useCallback(
    ({ item: acc, index }: { item: AccountType; index: number }) => {
      return (
        <Account
          onSelect={onAccountSelect}
          account={acc}
          withSettings={false}
          options={ACCOUNT_OPTIONS}
          withReceive
          withCopy={false}
          maxAccountAddrLength={32}
          onExtraHeightChange={onAccountExtraHeightChange}
          containerStyle={index === accounts.length - 1 ? spacings.mb0 : undefined}
          searchToHighlight={debouncedSearch}
        />
      )
    },
    [onAccountSelect, onAccountExtraHeightChange, accounts.length, debouncedSearch]
  )

  useEffect(() => {
    // Navigate to the dashboard after the account is selected to avoid showing the dashboard
    // of the previously selected account.
    if (!account || !pendingToBeSetSelectedAccount) return

    if (account.addr === pendingToBeSetSelectedAccount) {
      navigate(ROUTES.dashboard)
    }
  }, [account, navigate, pendingToBeSetSelectedAccount])

  return !pendingToBeSetSelectedAccount ? (
    <MobileLayoutContainer
      footer={
        <>
          <Button
            testID="button-add-account"
            text={t('Add account')}
            size="regular"
            onPress={openBottomSheet as any}
            childrenPosition="left"
            style={{ ...flexbox.alignSelfCenter, width: '100%' }}
          >
            <AddCircularIcon width={24} height={24} color={theme.onAccent} style={spacings.mrTy} />
          </Button>
          <Button
            testID="button-sync-with-extension"
            type="secondary"
            text={t('Sync with extension')}
            size="regular"
            onPress={openSyncBottomSheet as any}
            hasBottomSpacing={false}
            childrenPosition="left"
            style={{ ...flexbox.alignSelfCenter, width: '100%' }}
          >
            <SyncIcon width={24} height={24} color={theme.primaryText} style={spacings.mrTy} />
          </Button>
        </>
      }
    >
      <HeaderWithTitle>
        <HeaderButton
          icon={
            <SettingsIcon
              width={22}
              height={22}
              strokeWidth={getHeaderIconStrokeWidth(28, 22)}
              color={theme.primaryText}
            />
          }
          accessibilityLabel={t('Accounts settings')}
          onPress={() => navigate(WEB_ROUTES.accountsSettings)}
        />
      </HeaderWithTitle>
      <View style={[spacings.phSm, flexbox.flex1]} ref={accountsContainerRef}>
        <Search
          autoFocus={isWeb}
          control={control}
          style={styles.searchBar}
          containerStyle={spacings.mbTy}
        />
        <View style={flexbox.flex1}>
          {isReadyToRender && (
            <ScrollableWrapper
              type={WRAPPER_TYPES.FLAT_LIST}
              style={{ opacity: shouldDisplayAccounts ? 1 : 0 }}
              // Not on the list itself: Android leaves a list's own padding out of how far it scrolls
              contentContainerStyle={styles.container}
              wrapperRef={flatlistRef}
              data={accounts}
              renderItem={renderItem}
              getItemLayout={getItemLayout}
              keyExtractor={keyExtractor}
              onContentSizeChange={onListContentSizeChange}
              onLayout={onListLayout}
              onTouchStart={onListTouchStart}
              initialScrollIndex={initialScrollIndex}
              // The search keyboard covers the list, so it goes away once the list is scrolled
              keyboardDismissMode="on-drag"
              ListEmptyComponent={
                <View style={[flexbox.flex1, flexbox.center]}>
                  <Text>{t('No accounts found')}</Text>
                </View>
              }
            />
          )}
        </View>
      </View>
      <AddAccount sheetRef={sheetRef} closeBottomSheet={closeBottomSheet} />
      <SyncBottomSheet
        sheetRef={syncSheetRef}
        closeBottomSheet={closeSyncBottomSheet}
        onExportPress={() => {
          closeSyncBottomSheet()
          openExportSheet()
        }}
        onImportPress={() => {
          closeSyncBottomSheet()
          navigate(ROUTES.importFromExtension)
        }}
      />
      <ExportToExtensionSheet sheetRef={exportSheetRef} closeBottomSheet={closeExportSheet} />
    </MobileLayoutContainer>
  ) : (
    <DashboardSkeleton />
  )
}

export default React.memo(AccountSelectScreen)
