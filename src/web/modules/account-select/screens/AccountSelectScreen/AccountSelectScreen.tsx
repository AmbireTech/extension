import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LayoutChangeEvent, View } from 'react-native'

import { Account as AccountType } from '@ambire-common/interfaces/account'
import AddCircularIcon from '@common/assets/svg/AddCircularIcon'
import SettingsIcon from '@common/assets/svg/SettingsIcon'
import SyncIcon from '@common/assets/svg/SyncIcon'
import AccountsTabs, { AccountsTab } from '@common/components/AccountsTabs'
import useSheetRef from '@common/components/BottomSheet/useSheetRef'
import Button from '@common/components/Button'
import FooterGlassView from '@common/components/FooterGlassView'
import HeaderButton, { getHeaderIconStrokeWidth } from '@common/components/HeaderButton'
import LayoutWrapper from '@common/components/LayoutWrapper'
import ScrollableWrapper, { WRAPPER_TYPES } from '@common/components/ScrollableWrapper'
import Search from '@common/components/Search'
import Text from '@common/components/Text'
import { isPrivacyPoolsSupported } from '@common/config/env'
import useAccountsList from '@common/hooks/useAccountsList'
import useCompactLayout from '@common/hooks/useCompactLayout'
import useController from '@common/hooks/useController'
import useNavigation from '@common/hooks/useNavigation'
import usePrivacyPoolsAccounts, {
  filterPrivacyPoolsAccountsBySearch
} from '@common/hooks/usePrivacyPoolsAccounts'
import useRoute from '@common/hooks/useRoute'
import useTheme from '@common/hooks/useTheme'
import Account from '@common/modules/account-select/components/Account'
import AddAccount from '@common/modules/account-select/components/AddAccount'
import AddPrivacyPoolsAccountBottomSheet from '@common/modules/account-select/components/AddPrivacyPoolsAccountBottomSheet'
import SyncBottomSheet from '@common/modules/app-data-sync/components/SyncBottomSheet'
import DashboardSkeleton from '@common/modules/dashboard/components/Skeleton'
import { HeaderWithTitle } from '@common/modules/header/components/Header/Header'
import { ROUTES, WEB_ROUTES } from '@common/modules/router/constants/common'
import spacings, { SPACING_SM } from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import PrivacyPoolsAccountRow from '@web/modules/privacy-pools/components/PrivacyPoolsAccountRow'
import PrivacyPoolsAccountsEmptyState from '@web/modules/privacy-pools/components/PrivacyPoolsAccountsEmptyState'

import getStyles from './styles'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'
import type { PrivacyPoolsAccountDisplay } from '@common/hooks/usePrivacyPoolsAccounts'

const extractTriggerAddAccountSheetParam = (search: string | undefined): boolean | null => {
  if (!search) return null

  const params = new URLSearchParams(search)
  const addAccount = params.get('triggerAddAccountBottomSheet')

  // Remove the addAccount parameter
  if (addAccount) {
    params.delete('triggerAddAccountBottomSheet')
    const updatedSearch = params.toString()

    // Updated URL back into the app, handle it here.
    window.history.replaceState(null, '', `?${updatedSearch}`)

    return addAccount === 'true'
  }

  return null
}

const ACCOUNT_OPTIONS = { markSelected: true }
const privacyPoolsAccountKeyExtractor = (account: PrivacyPoolsAccountDisplay) => account.seedId
/** Used until the footer has been measured */
const FALLBACK_FOOTER_HEIGHT = 88

const selectAccount = (state: AllControllersMappingType['SelectedAccountController']) =>
  state.account
const selectPrivacyPoolsAccountId = (
  state: AllControllersMappingType['SelectedAccountController']
) => state.privacyPoolsAccountId

const AccountSelectScreen = () => {
  const { styles, theme } = useTheme(getStyles)
  const { isNarrowWebLayout } = useCompactLayout()
  const flatlistRef = useRef(null)
  const { accounts: privacyPoolsAccounts } = usePrivacyPoolsAccounts()
  const { search: routeParams } = useRoute()
  const { navigate } = useNavigation()
  const { state: account } = useController('SelectedAccountController', selectAccount)
  const { state: privacyPoolsAccountId } = useController(
    'SelectedAccountController',
    selectPrivacyPoolsAccountId
  )
  const { ref: sheetRef, open: openBottomSheet, close: closeBottomSheet } = useSheetRef()
  const {
    ref: syncSheetRef,
    open: openSyncBottomSheet,
    close: closeSyncBottomSheet
  } = useSheetRef()
  const {
    ref: privacyPoolsSheetRef,
    open: openPrivacyPoolsBottomSheet,
    close: closePrivacyPoolsBottomSheet
  } = useSheetRef()
  const { t } = useTranslation()
  const accountsContainerRef = useRef(null)
  const [pendingToBeSetSelectedAccount, setPendingToBeSetSelectedAccount] = useState('')
  const [pendingToBeSetSelectedPrivacyPoolsAccount, setPendingToBeSetSelectedPrivacyPoolsAccount] =
    useState('')
  // The search stays when switching tabs, so it filters the newly opened tab too. Opens on the
  // tab of the selected account.
  const [activeTab, setActiveTab] = useState<AccountsTab>(
    privacyPoolsAccountId ? 'private' : 'public'
  )
  // Reserves exactly as much scroll space as the floating footer occupies, so the last
  // account in the list is never covered by it. The narrow view footer doesn't float.
  const [footerHeight, setFooterHeight] = useState(0)
  const handleFooterLayout = useCallback((event: LayoutChangeEvent) => {
    setFooterHeight(event.nativeEvent.layout.height)
  }, [])
  const getListBottomInset = () => {
    // Under the list rather than over it, so the list needs no room for it
    if (isNarrowWebLayout) return 0

    return footerHeight ? footerHeight + SPACING_SM : FALLBACK_FOOTER_HEIGHT
  }
  const listBottomInset = getListBottomInset()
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

  const filteredPrivacyPoolsAccounts = useMemo(
    () => filterPrivacyPoolsAccountsBySearch(privacyPoolsAccounts, debouncedSearch, t),
    [privacyPoolsAccounts, debouncedSearch, t]
  )

  // The list's bottom inset ends exactly at a floating footer, so the last row keeps its margin
  // to stay off it. A footer under the list (narrow view) has its own padding, so there it doesn't
  const getRowContainerStyle = useCallback(
    (index: number, rowsCount: number) =>
      isNarrowWebLayout && index === rowsCount - 1 ? spacings.mb0 : undefined,
    [isNarrowWebLayout]
  )

  const renderItem = useCallback(
    ({ item: acc, index }: { item: AccountType; index: number }) => {
      return (
        <Account
          onSelect={onAccountSelect}
          account={acc}
          withSettings={false}
          options={ACCOUNT_OPTIONS}
          maxAccountAddrLength={32}
          onExtraHeightChange={onAccountExtraHeightChange}
          withReceive
          containerStyle={getRowContainerStyle(index, accounts.length)}
          searchToHighlight={debouncedSearch}
        />
      )
    },
    [
      onAccountSelect,
      onAccountExtraHeightChange,
      getRowContainerStyle,
      accounts.length,
      debouncedSearch
    ]
  )

  useEffect(() => {
    // Navigate to the dashboard after the account is selected to avoid showing the dashboard
    // of the previously selected account.
    if (!account || !pendingToBeSetSelectedAccount) return

    if (account.addr === pendingToBeSetSelectedAccount) {
      navigate(ROUTES.dashboard)
    }
  }, [account, navigate, pendingToBeSetSelectedAccount])

  // The same for a Privacy Pools account, selected by its recovery phrase id
  useEffect(() => {
    if (!pendingToBeSetSelectedPrivacyPoolsAccount) return

    if (privacyPoolsAccountId === pendingToBeSetSelectedPrivacyPoolsAccount) {
      navigate(ROUTES.dashboard)
    }
  }, [navigate, pendingToBeSetSelectedPrivacyPoolsAccount, privacyPoolsAccountId])

  const renderPrivacyPoolsAccount = useCallback(
    ({ item: privacyPoolsAccount, index }: { item: PrivacyPoolsAccountDisplay; index: number }) => (
      <PrivacyPoolsAccountRow
        account={privacyPoolsAccount}
        isSelected={privacyPoolsAccount.seedId === privacyPoolsAccountId}
        onSelect={setPendingToBeSetSelectedPrivacyPoolsAccount}
        containerStyle={getRowContainerStyle(index, filteredPrivacyPoolsAccounts.length)}
      />
    ),
    [privacyPoolsAccountId, getRowContainerStyle, filteredPrivacyPoolsAccounts.length]
  )

  const listContentContainerStyle = useMemo(
    () => ({ paddingBottom: listBottomInset }),
    [listBottomInset]
  )
  const noAccountsFound = <Text>{t('No accounts found')}</Text>
  // Only without any Privacy Pools account - when the search hides them all, nothing was found
  const privacyPoolsAccountsEmptyComponent = privacyPoolsAccounts.length ? (
    noAccountsFound
  ) : (
    <PrivacyPoolsAccountsEmptyState onAddPress={openPrivacyPoolsBottomSheet} />
  )
  const isPrivateTabOpen = isPrivacyPoolsSupported && activeTab === 'private'
  const listStyle = isPrivacyPoolsSupported ? styles.containerBelowTabs : styles.container

  const addAccountButton = (
    <Button
      testID="button-add-account"
      text={t('Add account')}
      size="regular"
      hasBottomSpacing={false}
      // The Private tab adds a Privacy Pools account right away
      onPress={(isPrivateTabOpen ? openPrivacyPoolsBottomSheet : openBottomSheet) as any}
      childrenPosition="left"
      style={isNarrowWebLayout ? { width: '100%' } : flexbox.flex1}
    >
      <AddCircularIcon width={24} height={24} color={theme.onAccent} style={spacings.mrTy} />
    </Button>
  )
  const syncWithMobileButton = (
    <Button
      testID="button-sync-with-mobile"
      type="secondary"
      text={t('Sync with mobile')}
      size="regular"
      hasBottomSpacing={false}
      onPress={openSyncBottomSheet as any}
      childrenPosition="left"
      // On the wide footer, only as wide as its own label, so it never wraps on two
      // rows. The primary action next to it takes whatever is left.
      style={isNarrowWebLayout ? { width: '100%' } : spacings.mr}
    >
      <SyncIcon width={24} height={24} color={theme.primaryText} style={spacings.mrTy} />
    </Button>
  )

  return !pendingToBeSetSelectedAccount && !pendingToBeSetSelectedPrivacyPoolsAccount ? (
    <LayoutWrapper>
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
      <View style={[spacings.pt, spacings.phSm, flexbox.flex1]} ref={accountsContainerRef}>
        <Search autoFocus control={control} style={styles.searchBar} />
        {isPrivacyPoolsSupported && (
          <AccountsTabs activeTab={activeTab} onTabChange={setActiveTab} />
        )}
        <View style={flexbox.flex1}>
          {/* Each tab gets its own list. A shared one keeps the render window of the other tab,
          and with `initialScrollIndex` set it isn't recomputed until scrolled, so coming back
          from an empty Private tab left the Public one blank. */}
          {isPrivateTabOpen ? (
            <ScrollableWrapper
              key="private"
              type={WRAPPER_TYPES.FLAT_LIST}
              style={listStyle}
              contentContainerStyle={listContentContainerStyle}
              data={filteredPrivacyPoolsAccounts}
              renderItem={renderPrivacyPoolsAccount}
              keyExtractor={privacyPoolsAccountKeyExtractor}
              ListEmptyComponent={privacyPoolsAccountsEmptyComponent}
            />
          ) : (
            // Without a regular account selected there is no row to scroll to, so nothing to wait for
            (isReadyToRender || !account) && (
              <ScrollableWrapper
                key="public"
                type={WRAPPER_TYPES.FLAT_LIST}
                style={[listStyle, { opacity: shouldDisplayAccounts ? 1 : 0 }]}
                contentContainerStyle={listContentContainerStyle}
                wrapperRef={flatlistRef}
                data={accounts}
                renderItem={renderItem}
                getItemLayout={getItemLayout}
                keyExtractor={keyExtractor}
                onContentSizeChange={onListContentSizeChange}
                onLayout={onListLayout}
                onTouchStart={onListTouchStart}
                initialScrollIndex={initialScrollIndex}
                ListEmptyComponent={noAccountsFound}
              />
            )
          )}
        </View>
        <FooterGlassView
          isSimpleBlur={false}
          // In a narrow view the footer sits under the list like on mobile, instead of floating over it
          absolute={!isNarrowWebLayout}
          fullWidth={isNarrowWebLayout}
          size={isNarrowWebLayout ? 'sm' : 'md'}
          innerContainerStyle={isNarrowWebLayout ? spacings.ph0 : undefined}
          onLayout={handleFooterLayout}
        >
          <View
            style={
              isNarrowWebLayout
                ? { width: '100%', gap: SPACING_SM }
                : [flexbox.directionRow, flexbox.alignCenter]
            }
          >
            {/* Mobile stacks "Add account" above "Sync with mobile"; the wide footer
            shows them side by side with the sync action leading instead. */}
            {isNarrowWebLayout ? (
              <>
                {addAccountButton}
                {syncWithMobileButton}
              </>
            ) : (
              <>
                {syncWithMobileButton}
                {addAccountButton}
              </>
            )}
          </View>
        </FooterGlassView>
      </View>
      <AddAccount sheetRef={sheetRef} closeBottomSheet={closeBottomSheet} />
      {isPrivacyPoolsSupported && (
        <AddPrivacyPoolsAccountBottomSheet
          // The one nested in `AddAccount` is mounted too, and the ids must differ
          id="add-privacy-pools-account-sheet"
          sheetRef={privacyPoolsSheetRef}
          closeBottomSheet={closePrivacyPoolsBottomSheet}
          // Closes as the flow moves on to the personalize step
          onFlowStart={closePrivacyPoolsBottomSheet}
        />
      )}
      <SyncBottomSheet
        sheetRef={syncSheetRef}
        closeBottomSheet={closeSyncBottomSheet}
        onExportPress={() => {
          closeSyncBottomSheet()
          navigate(WEB_ROUTES.exportToMobile)
        }}
        onImportPress={() => {
          closeSyncBottomSheet()
          navigate(WEB_ROUTES.importFromMobile)
        }}
      />
    </LayoutWrapper>
  ) : (
    <DashboardSkeleton />
  )
}

export default React.memo(AccountSelectScreen)
