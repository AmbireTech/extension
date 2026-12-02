import { AppState } from 'react-native'

import { AccountOpStatus } from '@ambire-common/libs/accountOp/types'
import i18n from '@common/config/localization'

import type { MainController } from '@ambire-common/controllers/main/main'
import type { SwapAndBridgeActiveRoute } from '@ambire-common/interfaces/swapAndBridge'
import type { SubmittedAccountOp } from '@ambire-common/libs/accountOp/submittedAccountOp'
import type { NotificationCategory } from '../constants'

export interface ActivityNotification {
  category: NotificationCategory
  title: string
  body: string
}

interface PendingOp {
  id: string
  accountAddr: string
  chainId: bigint
  identifier: string
}

type RouteStatus = SwapAndBridgeActiveRoute['routeStatus']

const FINISHED_ROUTE_STATUSES: RouteStatus[] = ['completed', 'refunded', 'failed']
const RUNNING_ROUTE_STATUSES: RouteStatus[] = ['in-progress', 'waiting-approval-to-resolve']

export const getPendingOps = (pendingOpsByAccount: Record<string, SubmittedAccountOp[]>) =>
  new Map<string, PendingOp>(
    Object.values(pendingOpsByAccount)
      .flat()
      .map((op) => [
        op.id,
        {
          id: op.id,
          accountAddr: op.accountAddr,
          chainId: op.chainId,
          identifier: op.identifiedBy.identifier
        }
      ])
  )

export const getRouteStatuses = (routes: SwapAndBridgeActiveRoute[]) =>
  new Map<string, RouteStatus>(
    routes.map((route) => [String(route.activeRouteId), route.routeStatus])
  )

/** Names a network for the user, with a plain fallback for one the wallet doesn't know */
export const createNetworkNameGetter =
  (mainCtrl: MainController) =>
  (chainId: bigint): string => {
    const network = mainCtrl.networks.networks.find(({ chainId: id }) => id === chainId)
    return network?.name || i18n.t('the network') || ''
  }

/** What to tell the user about a transaction that is no longer pending. Null for nothing */
export const getTransactionNotification = (
  status: AccountOpStatus | undefined,
  networkName: string
): ActivityNotification | null => {
  if (status === AccountOpStatus.Success)
    return {
      category: 'transactions',
      title: i18n.t('Transaction confirmed'),
      body: i18n.t('Your transaction on {{network}} went through.', { network: networkName })
    }
  if (status === AccountOpStatus.Failure)
    return {
      category: 'transactions',
      title: i18n.t('Transaction failed'),
      body: i18n.t("Your transaction on {{network}} didn't go through. Open Ambire to see why.", {
        network: networkName
      })
    }
  if (status === AccountOpStatus.BroadcastButStuck)
    return {
      category: 'transactions',
      title: i18n.t('Transaction is taking longer'),
      body: i18n.t(
        'Your transaction on {{network}} is taking longer than usual. Open Ambire to check it.',
        {
          network: networkName
        }
      )
    }

  return null
}

/** What to tell the user about a swap or a bridge that just finished */
export const getRouteNotification = (
  route: SwapAndBridgeActiveRoute,
  getNetworkName: (chainId: bigint) => string
): ActivityNotification | null => {
  const fromChainId = route.route?.fromChainId
  const toChainId = route.route?.toChainId
  const isSwap = !!fromChainId && fromChainId === toChainId

  if (route.routeStatus === 'completed') {
    const toToken = route.toAsset?.symbol ?? i18n.t('Your tokens')
    return {
      category: 'bridges',
      title: isSwap ? i18n.t('Swap done') : i18n.t('Bridge done'),
      body: toChainId
        ? i18n.t('{{token}} arrived on {{network}}.', {
            token: toToken,
            network: getNetworkName(BigInt(toChainId))
          })
        : i18n.t('{{token}} arrived.', { token: toToken })
    }
  }
  if (route.routeStatus === 'refunded') {
    const fromToken = route.fromAsset?.symbol ?? i18n.t('Your tokens')
    return {
      category: 'bridges',
      title: isSwap ? i18n.t('Swap refunded') : i18n.t('Bridge refunded'),
      body: i18n.t('{{token}} went back to your account.', { token: fromToken })
    }
  }
  if (route.routeStatus === 'failed')
    return {
      category: 'bridges',
      title: isSwap ? i18n.t('Swap failed') : i18n.t('Bridge failed'),
      body: i18n.t('Open Ambire to see what to do.')
    }

  return null
}

/**
 * Posts a notification when a transaction, a swap or a bridge finishes while the app is in
 * the background. Only the changes after the app left the foreground count, because
 * anything that finished while it was open was already on screen.
 *
 * Returns the function that stops it.
 */
export const startActivityNotifications = ({
  mainCtrl,
  notify,
  isRouteNotifiedElsewhere,
  onHasPendingChange,
  onError
}: {
  mainCtrl: MainController
  notify: (notification: ActivityNotification) => void
  /** A route whose result is notified elsewhere, e.g. in place of its progress on Android */
  isRouteNotifiedElsewhere: (routeId: string) => boolean
  /** Whether anything is still pending, reported while the app is in the background */
  onHasPendingChange: (hasPending: boolean) => void
  onError: (error: unknown) => void
}) => {
  let isWatching = false
  let pendingOps = new Map<string, PendingOp>()
  let routeStatuses = new Map<string, RouteStatus>()
  let hasPending: boolean | null = null

  const reportHasPending = () => {
    const nextHasPending =
      pendingOps.size > 0 ||
      [...routeStatuses.values()].some((status) => RUNNING_ROUTE_STATUSES.includes(status))
    if (nextHasPending === hasPending) return

    hasPending = nextHasPending
    onHasPendingChange(nextHasPending)
  }

  const getNetworkName = createNetworkNameGetter(mainCtrl)

  const takeSnapshot = () => {
    pendingOps = getPendingOps(mainCtrl.activity.broadcastedButNotConfirmed)
    routeStatuses = getRouteStatuses(mainCtrl.swapAndBridge.activeRoutes)
    reportHasPending()
  }

  const notifyFinishedTransactions = async () => {
    const nextPendingOps = getPendingOps(mainCtrl.activity.broadcastedButNotConfirmed)
    const finishedOps = [...pendingOps.values()].filter((op) => !nextPendingOps.has(op.id))
    pendingOps = nextPendingOps
    reportHasPending()
    if (!finishedOps.length) return

    // A swap or a bridge gets its own notification once it finishes, not one per transaction
    const routeTxnIds = new Set(
      mainCtrl.swapAndBridge.activeRoutes
        .map((route) => route.identifiedBy?.identifier)
        .filter(Boolean)
    )

    await Promise.all(
      finishedOps
        .filter((op) => !routeTxnIds.has(op.identifier))
        .map(async (op) => {
          const ops = await mainCtrl.activity.getInternalAccountOps(op.accountAddr, op.chainId)
          const finishedOp = ops.find(({ id }) => id === op.id)
          const notification = getTransactionNotification(
            finishedOp?.status,
            getNetworkName(op.chainId)
          )
          if (notification) notify(notification)
        })
    )
  }

  const notifyFinishedRoutes = () => {
    const routes = mainCtrl.swapAndBridge.activeRoutes
    routes.forEach((route) => {
      const routeId = String(route.activeRouteId)
      const previousStatus = routeStatuses.get(routeId)
      const hasJustFinished =
        !!previousStatus &&
        previousStatus !== route.routeStatus &&
        FINISHED_ROUTE_STATUSES.includes(route.routeStatus)
      if (!hasJustFinished || isRouteNotifiedElsewhere(routeId)) return

      const notification = getRouteNotification(route, getNetworkName)
      if (notification) notify(notification)
    })
    routeStatuses = getRouteStatuses(routes)
    reportHasPending()
  }

  const startOrStopWatching = (appState: string) => {
    isWatching = appState !== 'active'
    if (isWatching) takeSnapshot()
  }

  startOrStopWatching(AppState.currentState)
  const appStateSubscription = AppState.addEventListener('change', startOrStopWatching)
  const unsubscribeFromActivity = mainCtrl.activity.onUpdate(() => {
    if (isWatching) notifyFinishedTransactions().catch(onError)
  })
  const unsubscribeFromRoutes = mainCtrl.swapAndBridge.onUpdate(() => {
    if (!isWatching) return
    try {
      notifyFinishedRoutes()
    } catch (error) {
      onError(error)
    }
  })

  return () => {
    appStateSubscription.remove()
    unsubscribeFromActivity()
    unsubscribeFromRoutes()
  }
}
