import {
  ACCOUNT_DATA_DISPLAY_MAX_AGE,
  ACCOUNT_DATA_REFRESH_AGE
} from '@ambire-common/consts/account'
import { SelectedAccountPortfolio } from '@ambire-common/interfaces/selectedAccount'
import { syncStorage } from '@common/services/storage'

// Persists the last-known total balance per account so the shell can show it
// (pulsing) on the next open instead of a bare skeleton.

const STORAGE_KEY = 'dashboardBalanceCache'
/**
 * How often to rewrite an unchanged balance. An account with a genuinely static balance
 * (an empty one, or tokens with no price feed) would otherwise never be written again and
 * its `dataUpdatedAt` would freeze, so the shell would call it stale (and eventually drop it)
 * even though the portfolio keeps re-verifying it.
 */
export const CACHE_REFRESH_INTERVAL_MS = 60 * 1000

export interface DashboardBalanceCache {
  addr: string
  totalBalance: number
  /**
   * When the last stored balance had balance-affecting errors/warnings, the shell
   * shows a skeleton instead of the (possibly inaccurate) cached value.
   */
  hasBalanceAffectingErrors: boolean
  cachedAt: number
  /** When the oldest network in the balance was last fetched, so the age of the data itself */
  dataUpdatedAt: number
}

type DashboardBalanceCacheStore = { [addr: string]: DashboardBalanceCache }

const getStore = (): DashboardBalanceCacheStore => {
  try {
    const raw = syncStorage.get(STORAGE_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch (error) {
    console.error('Failed to read cached dashboard balances', error)
    return {}
  }
}

/**
 * When the oldest network that adds to the balance was last fetched. Networks with no balance
 * are left out, as they refresh rarely and one that keeps failing never gets a new timestamp.
 * For an account with no balance on any network, it is when the newest network was last
 * fetched, so a balance of 0 can still be cached. Null when no network was fetched.
 */
export const getPortfolioDataUpdatedAt = ({
  portfolioState,
  balancePerNetwork
}: Pick<SelectedAccountPortfolio, 'portfolioState' | 'balancePerNetwork'>): number | null => {
  const updatedAtPerNetwork = Object.entries(portfolioState)
    .map(([chainId, networkState]) => ({
      chainId,
      updatedAt: networkState?.lastSuccessfulUpdate
    }))
    .filter((entry): entry is { chainId: string; updatedAt: number } => !!entry.updatedAt)

  if (!updatedAtPerNetwork.length) return null

  const balanceUpdatedAts = updatedAtPerNetwork
    .filter(({ chainId }) => !!balancePerNetwork[chainId])
    .map(({ updatedAt }) => updatedAt)

  if (!balanceUpdatedAts.length) return Math.max(...updatedAtPerNetwork.map((e) => e.updatedAt))

  return Math.min(...balanceUpdatedAts)
}

/**
 * Stores the balance of an account and stamps it with the current time. Skips the write
 * when the same values, data age included, are already stored and were written less than
 * CACHE_REFRESH_INTERVAL_MS ago. The decision is made against the stored entry and not
 * against in-memory state, because the popup is torn down and rebuilt on every open.
 */
export const setCachedDashboardBalance = (
  {
    addr,
    totalBalance,
    hasBalanceAffectingErrors,
    dataUpdatedAt
  }: Omit<DashboardBalanceCache, 'cachedAt'>,
  now: number = Date.now()
) => {
  try {
    const store = getStore()
    const key = addr.toLowerCase()
    const cached = store[key]
    const isUnchanged =
      !!cached &&
      cached.totalBalance === totalBalance &&
      cached.hasBalanceAffectingErrors === hasBalanceAffectingErrors &&
      cached.dataUpdatedAt === dataUpdatedAt

    if (isUnchanged && now - cached.cachedAt < CACHE_REFRESH_INTERVAL_MS) return

    store[key] = { addr, totalBalance, hasBalanceAffectingErrors, cachedAt: now, dataUpdatedAt }
    syncStorage.set(STORAGE_KEY, JSON.stringify(store))
  } catch (error) {
    console.error('Failed to cache dashboard balance', error)
  }
}

/**
 * Returns the cached balances only when they belong to `addr` and the data is younger than
 * ACCOUNT_DATA_DISPLAY_MAX_AGE, so switching account from another screen can never surface a
 * stale/other balance.
 */
export const getCachedDashboardBalance = (
  addr?: string,
  now: number = Date.now()
): DashboardBalanceCache | null => {
  if (!addr) return null

  const store = getStore()
  const cached = store[addr.toLowerCase()]
  if (!cached) return null

  const isForRequestedAddress = cached?.addr?.toLowerCase() === addr.toLowerCase()
  // Entries written before `dataUpdatedAt` existed have no data age, so they are not shown
  const isFresh =
    typeof cached?.dataUpdatedAt === 'number' &&
    now - cached.dataUpdatedAt < ACCOUNT_DATA_DISPLAY_MAX_AGE

  if (!isForRequestedAddress || !isFresh) return null

  return cached
}

/**
 * Past ACCOUNT_DATA_REFRESH_AGE the cached balance is shown with a spinner (like the overview's
 * reloading state) to signal it may be outdated and is being refreshed.
 */
export const isCachedDashboardBalanceStale = (
  cache: DashboardBalanceCache,
  now: number = Date.now()
): boolean => now - cache.dataUpdatedAt > ACCOUNT_DATA_REFRESH_AGE
