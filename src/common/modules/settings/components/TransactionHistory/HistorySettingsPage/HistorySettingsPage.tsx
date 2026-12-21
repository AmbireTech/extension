import React, {
  ComponentType,
  FC,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState
} from 'react'
import { View } from 'react-native'
import { useSearchParams } from 'react-router-dom'

import { Account } from '@ambire-common/interfaces/account'
import { Network } from '@ambire-common/interfaces/network'
import NetworksIcon from '@common/assets/svg/NetworksIcon'
import Avatar from '@common/components/Avatar'
import NetworkIcon from '@common/components/NetworkIcon'
import AccountOption from '@common/components/Option/AccountOption'
import Pagination from '@common/components/Pagination'
import ScrollableWrapper from '@common/components/ScrollableWrapper'
import Select from '@common/components/Select'
import { SelectValue } from '@common/components/Select/types'
import Spinner from '@common/components/Spinner'
import Text from '@common/components/Text'
import { useTranslation } from '@common/config/localization'
import useController from '@common/hooks/useController'
import useControllerSession from '@common/hooks/useControllerSession'
import useTheme from '@common/hooks/useTheme'
import useWindowSize from '@common/hooks/useWindowSize'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import SettingsPageHeader from '@web/modules/settings/components/SettingsPageHeader'
import { SettingsRoutesContext } from '@web/modules/settings/contexts/SettingsRoutesContext'

import type { AllControllersMappingType } from '@common/constants/controllersMapping'

const ITEMS_PER_PAGE = 10

interface Props {
  HistoryComponent: ComponentType<{
    page?: number
    network?: Network
    account: Account
    sessionId: string
  }>
  /** Shown in place of the history while a Privacy Pools account, which has no address, is selected */
  PrivacyPoolsHistoryComponent: ComponentType<{ sessionId: string }>
  historyType: 'transactions' | 'messages'
  sessionId: string
}

const selectNetworks = (state: AllControllersMappingType['NetworksController']) => state.networks
const selectAccounts = (state: AllControllersMappingType['AccountsController']) => state.accounts
const selectAccount = (state: AllControllersMappingType['SelectedAccountController']) =>
  state.account
const selectSelectedType = (state: AllControllersMappingType['SelectedAccountController']) =>
  state.selectedType

const HistorySettingsPage: FC<Props> = ({
  HistoryComponent,
  PrivacyPoolsHistoryComponent,
  historyType,
  sessionId
}) => {
  const { state: networks } = useController('NetworksController', selectNetworks)
  const { state: activityState, dispatch: activityDispatch } = useController('ActivityController')
  const { state: accounts } = useController('AccountsController', selectAccounts)
  const { state: accountData } = useController('SelectedAccountController', selectAccount)
  const { state: selectedType } = useController('SelectedAccountController', selectSelectedType)
  const [page, setPage] = useState(1)
  const { t } = useTranslation()
  const { maxWidthSize } = useWindowSize()
  const { setCurrentSettingsPage } = useContext(SettingsRoutesContext)
  const [, setSearchParams] = useSearchParams()
  const { theme } = useTheme()

  const ALL_NETWORKS_OPTION = useMemo(
    () => ({
      value: 'all',
      label: <Text type="label">All networks</Text>,
      icon: (
        <View
          style={[
            spacings.phMi,
            spacings.pvMi,
            { backgroundColor: theme.neutral300, borderRadius: '100%' }
          ]}
        >
          <NetworksIcon width={24} height={24} />
        </View>
      )
    }),
    [theme.neutral300]
  )

  useEffect(() => {
    setCurrentSettingsPage(historyType)
  }, [setCurrentSettingsPage, historyType])

  const itemsTotal =
    (historyType === 'messages'
      ? activityState.signedMessages?.[sessionId]?.result.itemsTotal
      : activityState.accountsOps?.[sessionId]?.result.itemsTotal) || 0

  const [account, setAccount] = useState<Account | undefined>(
    accounts.find((acc) => acc.addr === accountData?.addr)
  )
  const [network, setNetwork] = useState<Network | null>(null)

  const accountsOptions: SelectValue[] = useMemo(() => {
    return accounts.map((acc) => ({
      value: acc.addr,
      // As the option's icon, so the select places it like every other round icon
      icon: (
        <Avatar
          pfp={acc.preferences.pfp}
          address={acc.addr}
          size={32}
          smartAccountType={(acc.creation && 'Ambire') || (acc.safeCreation && 'Safe')}
          // The option already spaces its icon from the text
          style={spacings.pr0}
        />
      ),
      label: <AccountOption acc={acc} withAvatar={false} />,
      extraSearchProps: { accountLabel: acc.preferences.label }
    }))
  }, [accounts])

  const networksOptions: SelectValue[] = useMemo(
    () => [
      ALL_NETWORKS_OPTION,
      ...networks.map((n) => ({
        value: n.name,
        label: <Text type="label">{n.name}</Text>,
        icon: <NetworkIcon key={n.chainId.toString()} id={n.chainId.toString()} />
      }))
    ],
    [networks]
  )

  const isLoading = useMemo(() => {
    if (historyType === 'messages') {
      return account?.addr !== activityState.signedMessages[sessionId]?.filters.account
    }

    // Loading check for history type = 'transactions'
    return (
      account?.addr !== activityState.accountsOps[sessionId]?.filters.account ||
      network?.chainId !== activityState.accountsOps[sessionId]?.filters.chainId
    )
  }, [
    account?.addr,
    activityState.signedMessages,
    activityState.accountsOps,
    sessionId,
    historyType,
    network?.chainId
  ])

  useEffect(() => {
    if (!account?.addr) return

    if (historyType === 'transactions') {
      activityDispatch({
        type: 'method',
        params: {
          method: 'filterAccountsOps',
          args: [
            sessionId,
            {
              account: account.addr,
              chainId: network?.chainId
            },
            {
              itemsPerPage: ITEMS_PER_PAGE,
              fromPage: page - 1
            }
          ]
        }
      })
    } else {
      activityDispatch({
        type: 'method',
        params: {
          method: 'filterSignedMessages',
          args: [
            sessionId,
            {
              account: account.addr,
              chainId: network?.chainId
            },
            {
              itemsPerPage: ITEMS_PER_PAGE,
              fromPage: page - 1
            }
          ]
        }
      })
    }
  }, [activityDispatch, account?.addr, network, page, sessionId, historyType])

  useControllerSession({
    open: () =>
      // Initialize the port session. This is necessary to automatically terminate the session when the tab is closed.
      // The process is managed in the background using port.onDisconnect,
      // as there is no reliable window event triggered when a tab is closed.
      setSearchParams((prev) => {
        prev.set('sessionId', sessionId)
        return prev
      }),
    // The session removal when the window is forcefully closed is handled
    // in the port.onDisconnect callback in the background.
    close: () => {
      if (historyType === 'transactions') {
        activityDispatch({
          type: 'method',
          params: {
            method: 'resetAccountsOpsFilters',
            args: [sessionId]
          }
        })

        return
      }

      activityDispatch({
        type: 'method',
        params: {
          method: 'resetSignedMessagesFilters',
          args: [sessionId]
        }
      })
    }
  })

  // Reset network filter state when a network is removed
  useEffect(() => {
    if (network?.chainId && !networks.find((n) => n.chainId === network?.chainId)) {
      setNetwork(null)
    }
  }, [network?.chainId, networks])

  const handleSetAccountValue = useCallback(
    (accountOption: SelectValue) => {
      setPage(1)
      setAccount(accounts.filter((acc) => acc.addr === accountOption.value)[0])
    },
    [accounts]
  )

  const handleSetNetworkValue = useCallback(
    (networkOption: SelectValue) => {
      setPage(1)
      if (networkOption.value === 'all') {
        setNetwork(null)
        return
      }
      setNetwork(networks.filter((n) => n.name === networkOption.value)[0] ?? null)
    },
    [networks]
  )

  const goToNextPageDisabled = useMemo(() => {
    return ITEMS_PER_PAGE * page - itemsTotal >= 0
  }, [itemsTotal, page])

  const title = historyType === 'messages' ? 'Signed messages' : 'Transaction history'

  if (selectedType === 'privacyPools') {
    return (
      <>
        <SettingsPageHeader title={title} />
        <PrivacyPoolsHistoryComponent sessionId={sessionId} />
      </>
    )
  }

  if (!account) {
    return (
      <View style={[flexbox.flex1, flexbox.center]}>
        <Spinner />
      </View>
    )
  }

  return (
    <>
      <SettingsPageHeader title={title} />
      <View style={[flexbox.directionRow, flexbox.justifySpaceBetween, spacings.mbSm]}>
        <Select
          setValue={handleSetAccountValue}
          containerStyle={{ width: maxWidthSize('xl') ? 420 : 340, ...spacings.mr }}
          options={accountsOptions}
          value={accountsOptions.find((opt) => opt.value === account.addr)}
        />
        {historyType !== 'messages' && (
          <Select
            testID="history-network-filter"
            setValue={handleSetNetworkValue}
            containerStyle={{ width: 260 }}
            options={networksOptions}
            value={
              networksOptions.find((opt) => opt.value === network?.name) ?? ALL_NETWORKS_OPTION
            }
          />
        )}
      </View>
      {!isLoading ? (
        <>
          {historyType === 'messages' &&
            !!activityState?.signedMessages?.[sessionId]?.result.items?.length && (
              <View style={[flexbox.directionRow, spacings.phSm, spacings.mbTy]}>
                <View style={flexbox.flex1}>
                  <Text type="caption" weight="medium" appearance="secondaryText">
                    {t('Apps')}
                  </Text>
                </View>
                <View style={flexbox.flex1}>
                  <Text type="caption" weight="medium" appearance="secondaryText">
                    {t('Submitted on')}
                  </Text>
                </View>
                <View style={flexbox.flex1}>
                  <Text type="caption" weight="medium" appearance="secondaryText">
                    {t('Sign type')}
                  </Text>
                </View>
                <View style={{ width: 15, height: 1 }} />
              </View>
            )}
          <ScrollableWrapper
            style={[spacings.mbXl, flexbox.flex1]}
            {...(historyType === 'messages' &&
            !!activityState.signedMessages?.[sessionId]?.result.items.length
              ? { stickyHeaderIndices: [0] }
              : {})}
          >
            <HistoryComponent
              page={page}
              account={account}
              network={network ?? undefined}
              sessionId={sessionId}
            />
          </ScrollableWrapper>
        </>
      ) : (
        <View style={[flexbox.flex1, flexbox.center]}>
          <Spinner />
        </View>
      )}
      <Pagination
        maxPages={Math.ceil(itemsTotal / ITEMS_PER_PAGE)}
        isNextDisabled={goToNextPageDisabled}
        style={{ marginLeft: 'auto' }}
        page={page}
        setPage={(p) => setPage(p)}
      />
    </>
  )
}

export default React.memo(HistorySettingsPage)
