import Fuse from 'fuse.js'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { FlatList, LayoutChangeEvent, useWindowDimensions } from 'react-native'

import { Account as AccountType } from '@ambire-common/interfaces/account'
import { isSmartAccount } from '@ambire-common/libs/account/account'
import { getSearchableNames } from '@ambire-common/services/nameResolvers'
import { isWeb } from '@common/config/env'
import useController from '@common/hooks/useController'
import useGetSigningKeyAddrs from '@common/hooks/useGetSigningKeyAddrs'
import useDebounce from '@common/hooks/useDebounce'
import { usePendingAccountAddrs } from '@common/hooks/usePendingRequestsCount'
import {
  ACCOUNT_SELECT_ACCOUNT_HEIGHT,
  ACCOUNT_SELECT_ACCOUNT_MB
} from '@common/modules/account-select/components/Account/styles'
import { searchByAddressAndText, TEXT_SEARCH_FUSE_OPTIONS } from '@common/utils/search'

import getInitialScrollIndex from './getInitialScrollIndex'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const ITEM_HEIGHT = ACCOUNT_SELECT_ACCOUNT_HEIGHT + ACCOUNT_SELECT_ACCOUNT_MB

const SEARCH_DEBOUNCE_IN_MS = 350

const FUSE_KEYS = [
  { name: 'label', weight: 0.5 },
  { name: 'domainNames', weight: 0.3 },
  { name: 'keyLabels', weight: 0.2 },
  { name: 'smart', weight: 0.1 },
  // Lets "pending" find the accounts with the pending badge
  { name: 'pending', weight: 0.1 }
]

const FUSE_OPTIONS = { ...TEXT_SEARCH_FUSE_OPTIONS, keys: FUSE_KEYS }

const selectDomains = (state: AllControllersMappingType['DomainsController']) => state.domains
const selectAccounts = (state: AllControllersMappingType['AccountsController']) => state.accounts
const selectKeys = (state: AllControllersMappingType['KeystoreController']) => state.keys
const selectAccount = (state: AllControllersMappingType['SelectedAccountController']) =>
  state.account

/**
 * Powers the accounts list on the account select and the accounts settings screens.
 * Pass `flatlistRef` to also get the list positioned on the selected account from its
 * very first render - the caller then has to mount the list only once `isReadyToRender`
 * is true, because `initialScrollIndex` is read on the first mount alone.
 */
const useAccountsList = ({
  flatlistRef
}: {
  flatlistRef?: React.RefObject<FlatList<AccountType> | null>
} = {}) => {
  const { control, watch } = useForm({
    mode: 'all',
    defaultValues: {
      search: ''
    }
  })
  const search = watch('search')
  // The raw value drives the input so the caret stays instant, the debounced one drives
  // the filtering, which walks every account across five fields
  const debouncedSearch = useDebounce({ value: search, delay: SEARCH_DEBOUNCE_IN_MS })
  const [isListPositioned, setIsListPositioned] = useState(false)
  const [hasSearched, setHasSearched] = useState(false)
  if (debouncedSearch && !hasSearched) setHasSearched(true)
  const { state: domains } = useController('DomainsController', selectDomains)
  const { state: accounts } = useController('AccountsController', selectAccounts)
  const { state: keys } = useController('KeystoreController', selectKeys)
  const { state: selectedAccount } = useController('SelectedAccountController', selectAccount)
  const { height: windowHeight } = useWindowDimensions()
  const prevSearchRef = useRef(debouncedSearch)
  const pendingAccountAddrs = usePendingAccountAddrs(accounts)
  const getSigningKeyAddrs = useGetSigningKeyAddrs()

  const searchableAccounts = useMemo(
    () =>
      accounts.map((account) => ({
        account,
        label: account.preferences.label.toLowerCase(),
        keyLabels: keys
          .filter((key) => getSigningKeyAddrs(account).includes(key.addr))
          .map((key) => `${key.label} ${key.type}`.toLowerCase())
          .join(' '),
        domainNames: getSearchableNames(domains[account.addr]?.names),
        address: account.addr,
        smart: isSmartAccount(account) ? 'smart' : '',
        pending: pendingAccountAddrs.has(account.addr) ? 'pending' : ''
      })),
    [accounts, domains, keys, pendingAccountAddrs, getSigningKeyAddrs]
  )

  // Indexing is the expensive half of Fuse and depends only on the list, so it is built
  // once per list rather than on every keystroke
  const fuse = useMemo(
    () =>
      new Fuse(searchableAccounts, FUSE_OPTIONS, Fuse.createIndex(FUSE_KEYS, searchableAccounts)),
    [searchableAccounts]
  )

  const filteredAccounts = useMemo(() => {
    if (!debouncedSearch) return accounts

    return searchByAddressAndText({ items: searchableAccounts, fuse, search: debouncedSearch }).map(
      ({ account }) => account
    )
  }, [accounts, fuse, searchableAccounts, debouncedSearch])

  // Against the filtered list, because that is what the FlatList is rendering
  const selectedAccountIndex = filteredAccounts.findIndex(
    (account) => account.addr === selectedAccount?.addr
  )

  const keyExtractor = useCallback((account: AccountType) => account.addr, [])

  /** How far each row's height is from the default one, mostly because its badges wrapped */
  const [extraHeights, setExtraHeights] = useState<Record<AccountType['addr'], number>>({})

  const onAccountExtraHeightChange = useCallback(
    (addr: AccountType['addr'], extraHeight: number) =>
      setExtraHeights((prev) =>
        (prev[addr] ?? 0) === extraHeight ? prev : { ...prev, [addr]: extraHeight }
      ),
    []
  )

  /** The height a row takes in the list, including the gap below it */
  const getAccountItemHeight = useCallback(
    (addr: AccountType['addr']) => ITEM_HEIGHT + (extraHeights[addr] ?? 0),
    [extraHeights]
  )

  const getItemLayout = useMemo(() => {
    // The offsets add up the heights of the rows above, so they are worked out once per
    // list instead of on every call
    let offsetsFor: ArrayLike<AccountType> | null | undefined
    let offsets: number[] = []

    return (data: ArrayLike<AccountType> | null | undefined, index: number) => {
      if (data !== offsetsFor) {
        offsetsFor = data
        offsets = []
        let offset = 0
        for (let i = 0; i < (data?.length ?? 0); i++) {
          offsets.push(offset)
          offset += getAccountItemHeight(data![i]!.addr)
        }
      }

      return {
        length: data?.[index] ? getAccountItemHeight(data[index].addr) : ITEM_HEIGHT,
        offset: offsets[index] ?? ITEM_HEIGHT * index,
        index
      }
    }
  }, [getAccountItemHeight])

  /**
   * `initialScrollIndex` only fixes which rows are rendered. react-native-web still
   * applies the scroll itself imperatively, from its own `onContentSizeChange`, so the
   * list is painted at the top for one frame before it lands on the selected account.
   * Our callback runs in that same commit, right after the scroll, which is the point
   * at which the list is safe to show.
   */
  const [listContentHeight, setListContentHeight] = useState(0)
  const onListContentSizeChange = useCallback((_width: number, height: number) => {
    setIsListPositioned(true)
    setListContentHeight(height)
  }, [])

  const [listHeight, setListHeight] = useState(0)
  const onListLayout = useCallback(
    ({ nativeEvent }: LayoutChangeEvent) => setListHeight(nativeEvent.layout.height),
    []
  )

  /**
   * Positions the list in its first commit, instead of rendering it from the top and
   * scrolling it afterwards (which leaves the rows now in the viewport blank until the
   * batching scheduler catches up). `getItemLayout` lets the list resolve the offset on
   * its own and clamp it to the content.
   *
   * Dropped after the first search, as the list then starts at the top. Kept, it stops the
   * list from keeping its first rows rendered, so clearing a search with no results left it
   * blank until scrolled.
   */
  const initialScrollIndex = hasSearched
    ? undefined
    : getInitialScrollIndex({
        selectedAccountIndex,
        accountsCount: filteredAccounts.length,
        itemHeight: ITEM_HEIGHT,
        windowHeight
      })

  /**
   * Whether the list opens on the selected account rather than at the top. Not only when it has an
   * `initialScrollIndex`: that one is worked out from the window's height, so a list shorter than
   * the window (on a phone, under the search) gets none even when the account is out of its view.
   */
  const opensOnSelectedAccount = !!flatlistRef && !hasSearched && selectedAccountIndex > 0

  /**
   * The rows above the selected account are not rendered when the list opens, so they are
   * placed by the estimated height until they mount and report their own. Until the user
   * touches the list, it goes back to the selected account whenever they do. Capped by the
   * list's own height rather than the window's, which `initialScrollIndex` has to guess.
   */
  const isUserInListRef = useRef(false)
  const onListTouchStart = useCallback(() => {
    isUserInListRef.current = true
  }, [])

  useLayoutEffect(() => {
    if (isUserInListRef.current || !opensOnSelectedAccount) return
    if (!isListPositioned || !listHeight || !listContentHeight) return

    const { offset } = getItemLayout(filteredAccounts, selectedAccountIndex)
    const maxOffset = Math.max(0, listContentHeight - listHeight)
    flatlistRef?.current?.scrollToOffset({ offset: Math.min(offset, maxOffset), animated: false })
  }, [
    filteredAccounts,
    flatlistRef,
    getItemLayout,
    isListPositioned,
    listContentHeight,
    listHeight,
    opensOnSelectedAccount,
    selectedAccountIndex
  ])

  // The web has no touch for the mouse wheel, the scrollbar or the keyboard
  useEffect(() => {
    const node = isWeb && isListPositioned ? flatlistRef?.current?.getScrollableNode() : null
    if (!node) return

    const events = ['wheel', 'mousedown', 'keydown', 'touchstart']
    events.forEach((event) => node.addEventListener(event, onListTouchStart, { passive: true }))

    return () => events.forEach((event) => node.removeEventListener(event, onListTouchStart))
  }, [flatlistRef, isListPositioned, onListTouchStart])

  // Scrolls to top on search
  useEffect(() => {
    if (prevSearchRef.current === debouncedSearch) return

    prevSearchRef.current = debouncedSearch
    flatlistRef?.current?.scrollToOffset({ animated: false, offset: 0 })
  }, [flatlistRef, debouncedSearch])

  return {
    accounts: filteredAccounts,
    selectedAccountIndex,
    control,
    search,
    /** The search value the filtering follows, for filtering other lists along with this one */
    debouncedSearch,
    /**
     * Whether `accounts` is narrowed by the search. Follows the debounced value the filtering
     * uses, so it can lag behind `search` while typing
     */
    isFiltered: !!debouncedSearch,
    keyExtractor,
    getItemLayout,
    onAccountExtraHeightChange,
    onListContentSizeChange,
    onListLayout,
    onListTouchStart,
    initialScrollIndex,
    // Nothing to hide when the list starts at the top, so it shows right away
    shouldDisplayAccounts: !opensOnSelectedAccount || isListPositioned,
    // Gated on the unfiltered accounts so an empty search result still renders the
    // list (and with it the empty state) instead of unmounting it
    isReadyToRender: !flatlistRef || accounts.length > 0
  }
}

export default useAccountsList
