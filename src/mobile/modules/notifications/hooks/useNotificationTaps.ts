import { isAddress } from 'ethers'
import { useEffect, useRef, useState } from 'react'
import { Linking } from 'react-native'

import { captureException } from '@common/config/analytics/CrashAnalytics'
import { AllControllersMappingType } from '@common/constants/controllersMapping'
import useController from '@common/hooks/useController'
import useNavigation from '@common/hooks/useNavigation'
import { ROUTES } from '@common/modules/router/constants/common'

import {
  clearLaunchNotificationTap,
  getLaunchNotificationTap,
  NotificationTap,
  subscribeToNotificationTaps
} from '../services/nativeNotifications'
import { getOpenableNotificationUrl } from '../services/notificationLinks'
import { getSafeAddressByTag } from '../services/safeTags'

/**
 * `isSafeRequest`: a Safe got a new request, which the app may not have fetched yet.
 * `accountAddr`: the account it is about, selected before the screen opens
 */
type TapTarget = { tapId: string; isSafeRequest: boolean; accountAddr: string | null } & (
  | { route: string }
  | { url: string }
)

/** The screens a notification may open. Anything else in a push is ignored */
const NOTIFICATION_ROUTES = new Set<string>([ROUTES.dashboard])

/** The account a notification is about: named by the app's own, by a tag in a Safe push */
const getTapAccountAddr = (accountAddr: unknown, safeTag: unknown) => {
  if (typeof accountAddr === 'string' && isAddress(accountAddr)) return accountAddr
  if (typeof safeTag === 'string') return getSafeAddressByTag(safeTag)

  return null
}

const getTapTarget = (tap: NotificationTap | null): TapTarget | null => {
  if (!tap?.data || typeof tap.data !== 'object') return null

  const { route, url, category, accountAddr, safeTag } = tap.data as {
    route?: unknown
    url?: unknown
    category?: unknown
    accountAddr?: unknown
    safeTag?: unknown
  }
  const isSafeRequest = category === 'safe'
  const target = {
    tapId: tap.id,
    isSafeRequest,
    accountAddr: getTapAccountAddr(accountAddr, safeTag)
  }
  // A Safe's requests are listed in the dashboard's Activity tab
  if (isSafeRequest && route === ROUTES.dashboard)
    return { ...target, route: `${ROUTES.dashboard}?tab=activity` }
  if (typeof route === 'string' && NOTIFICATION_ROUTES.has(route)) return { ...target, route }
  const openableUrl = getOpenableNotificationUrl(url)
  if (openableUrl) return { ...target, url: openableUrl }

  return null
}

const selectSelectedAccountAddr = (state: AllControllersMappingType['SelectedAccountController']) =>
  state.account?.addr
const selectAccounts = (state: AllControllersMappingType['AccountsController']) => state.accounts

/**
 * Opens what a tapped notification points to, including the one that launched the app.
 * Held until the wallet is unlocked, so the unlock screen comes first.
 */
const useNotificationTaps = (isUnlocked: boolean) => {
  const { navigate } = useNavigation()
  const { dispatch: mainDispatch } = useController('MainController')
  const { state: selectedAccountAddr } = useController(
    'SelectedAccountController',
    selectSelectedAccountAddr
  )
  const { state: accounts } = useController('AccountsController', selectAccounts)
  const [pendingTarget, setPendingTarget] = useState<TapTarget | null>(() =>
    getTapTarget(getLaunchNotificationTap())
  )
  // The tap that launched the app can also reach the listener, so each tap opens once
  const openedTapIdRef = useRef<string | null>(null)

  useEffect(() => {
    clearLaunchNotificationTap()

    return subscribeToNotificationTaps((tap) => {
      const target = getTapTarget(tap)
      if (target) setPendingTarget(target)
    })
  }, [])

  useEffect(() => {
    if (!pendingTarget || !isUnlocked || openedTapIdRef.current === pendingTarget.tapId) return

    openedTapIdRef.current = pendingTarget.tapId
    const { accountAddr } = pendingTarget
    const shouldSelectAccount =
      !!accountAddr &&
      accountAddr !== selectedAccountAddr &&
      accounts.some(({ addr }) => addr === accountAddr)
    // Selecting an account fetches its Safe requests anew. Otherwise they are fetched again
    // only after a few minutes, so a request that came in since would be missing
    if (shouldSelectAccount)
      mainDispatch({ type: 'method', params: { method: 'selectAccount', args: [accountAddr] } })
    else if (pendingTarget.isSafeRequest)
      mainDispatch({ type: 'method', params: { method: 'refreshSafeTxns', args: [] } })
    if ('route' in pendingTarget) {
      navigate(pendingTarget.route)
      return
    }

    Linking.openURL(pendingTarget.url).catch((error) => {
      console.error('Notifications: opening the link failed', error)
      captureException(error)
    })
  }, [pendingTarget, isUnlocked, navigate, mainDispatch, selectedAccountAddr, accounts])
}

export default useNotificationTaps
