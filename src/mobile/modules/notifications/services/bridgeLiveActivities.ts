import { isHexString } from 'ethers'
import { requireOptionalNativeModule } from 'expo'
import { AppRegistry, AppState, Platform } from 'react-native'

import i18n from '@common/config/localization'

import {
  ActivityNotification,
  createNetworkNameGetter,
  getPendingOps,
  getRouteNotification
} from './activityNotifications'
import { keepTimersRunningDuring } from './backgroundTimers'

import type { MainController } from '@ambire-common/controllers/main/main'
import type { SwapAndBridgeActiveRoute } from '@ambire-common/interfaces/swapAndBridge'
import type { LiveActivityRegistration, NotificationsRelayer } from './notificationsRelayer'

/** `unknown`: the app lost track of the bridge, so the card shows no result */
type BridgeActivityStatus = 'progress' | 'success' | 'refunded' | 'failure' | 'unknown'

export interface BridgeActivityState {
  status: BridgeActivityStatus
  title: string
  detail: string
}

/**
 * The native module in modules/ambire-live-activity: a Live Activity on iOS, an ongoing
 * progress notification kept up by a foreground service on Android
 */
interface AmbireLiveActivityModule {
  areEnabled: () => boolean
  /** `isUpdatedByPush`, iOS only: the relayer can end the card, see `onPushToken` */
  start: (
    routeId: string,
    path: string,
    state: BridgeActivityState,
    isUpdatedByPush?: boolean
  ) => Promise<void>
  end: (routeId: string, state: BridgeActivityState) => Promise<void>
  /** iOS only: the bridges shown, also those started before the app restarted */
  getRouteIds?: () => string[]
  /** Android only: shows the result in place of the progress. False when the bridge isn't shown */
  finish?: (routeId: string, state: BridgeActivityState) => Promise<boolean>
  /** Android only: sent while a bridge or a transaction runs, as the app's own timers may be paused */
  addListener(eventName: 'onBackgroundTick', listener: () => void): { remove: () => void }
  /** iOS only: the push token of a card started with `isUpdatedByPush`, sent again when it changes */
  addListener(
    eventName: 'onPushToken',
    listener: (event: { routeId: string; token: string }) => void
  ): { remove: () => void }
}

const LiveActivity = requireOptionalNativeModule<AmbireLiveActivityModule>('AmbireLiveActivity')

/**
 * Whether the user turned off Live Activities for Ambire in the iOS settings, or refused them
 * when iOS first asked. Apps can't ask for them, only send the user to the settings.
 */
export const areLiveActivitiesTurnedOff = () =>
  Platform.OS === 'ios' && !!LiveActivity && !LiveActivity.areEnabled()

/** Run by the Android service that shows the progress (BridgeProgressService.kt) */
const BRIDGE_PROGRESS_TASK = 'AmbireBridgeProgress'

/** The bridges and the Android transactions the service shows, by route or progress id */
const runningProgressIds = new Set<string>()
/**
 * The Android bridges shown as a progress notification in this session. Their result replaces
 * the progress (or is posted from here when it can't), so the regular notification skips them
 */
const androidProgressBridgeIds = new Set<string>()

/** Whether the bridge's result is notified from here rather than as a regular notification */
export const isBridgeResultShownByLiveActivity = (routeId: string) =>
  androidProgressBridgeIds.has(routeId)
let finishBridgeProgressTask: (() => void) | null = null

/**
 * The Android service's task. It lasts while a bridge or a transaction runs, because React
 * Native keeps the JS timers of a backgrounded app running only during such a task, and the
 * controllers need them to keep checking it. Its end stops the service.
 */
export const waitForProgressToFinish = () =>
  new Promise<void>((resolve) => {
    if (!runningProgressIds.size) {
      resolve()
      return
    }
    finishBridgeProgressTask = resolve
  })

const markProgressFinished = (progressId: string) => {
  runningProgressIds.delete(progressId)
  if (runningProgressIds.size) return

  finishBridgeProgressTask?.()
  finishBridgeProgressTask = null
}

if (Platform.OS === 'android')
  AppRegistry.registerHeadlessTask(
    BRIDGE_PROGRESS_TASK,
    () => () => keepTimersRunningDuring(waitForProgressToFinish)
  )

const ACTIVITY_STATUS_BY_ROUTE_STATUS: Partial<
  Record<SwapAndBridgeActiveRoute['routeStatus'], BridgeActivityStatus>
> = {
  'in-progress': 'progress',
  'waiting-approval-to-resolve': 'progress',
  completed: 'success',
  refunded: 'refunded',
  failed: 'failure'
}

export const isBridge = ({ route }: SwapAndBridgeActiveRoute) =>
  !!route?.fromChainId && !!route?.toChainId && route.fromChainId !== route.toChainId

/** What the Live Activity of a bridge shows. Null while the bridge hasn't started */
export const getBridgeActivityState = (
  route: SwapAndBridgeActiveRoute,
  getNetworkName: (chainId: bigint) => string
): BridgeActivityState | null => {
  const status = ACTIVITY_STATUS_BY_ROUTE_STATUS[route.routeStatus]
  if (!status) return null

  if (status === 'progress')
    return {
      status,
      title: i18n.t('Bridging {{token}}', {
        token: route.fromAsset?.symbol ?? i18n.t('your tokens')
      }),
      detail: i18n.t('This usually takes a few minutes. You can close Ambire meanwhile.')
    }

  const notification = getRouteNotification(route, getNetworkName)
  if (!notification) return null

  return { status, title: notification.title, detail: notification.body }
}

/** How the relayer finds the bridge at its provider. Null for a provider it can't ask */
const getRelayerBridgeLookup = (route: SwapAndBridgeActiveRoute) => {
  const bridgeName = route.route?.usedBridgeNames?.[0]
  const quoteId = route.route?.routeId
  if (route.route?.providerId === 'lifi' && bridgeName)
    return { provider: 'lifi' as const, bridge: bridgeName }
  if (route.route?.providerId === 'socketv3' && quoteId)
    return { provider: 'bungee' as const, quoteId }

  return null
}

/**
 * What the relayer needs to end a bridge's card while the app is closed: how to find the bridge
 * at its provider and the texts to end it with. Null for a bridge it can't follow
 */
export const getLiveActivityRegistration = (
  route: SwapAndBridgeActiveRoute,
  token: string,
  getNetworkName: (chainId: bigint) => string
): LiveActivityRegistration | null => {
  const lookup = getRelayerBridgeLookup(route)
  const txHash = route.userTxHash
  if (!route.route || !lookup || !txHash || !isHexString(txHash, 32)) return null

  const success = getBridgeActivityState({ ...route, routeStatus: 'completed' }, getNetworkName)
  const refunded = getBridgeActivityState({ ...route, routeStatus: 'refunded' }, getNetworkName)
  const failure = getBridgeActivityState({ ...route, routeStatus: 'failed' }, getNetworkName)
  if (!success || !refunded || !failure) return null

  return {
    token,
    ...lookup,
    txHash,
    fromChainId: route.route.fromChainId,
    toChainId: route.route.toChainId,
    // Only Bungee reports failed bridges, and a relayer before Bungee support refuses the key
    endStates: lookup.provider === 'bungee' ? { success, refunded, failure } : { success, refunded }
  }
}

/** For a bridge the app no longer knows, so it can't tell how it went */
const getUnknownBridgeState = (): BridgeActivityState => ({
  status: 'unknown',
  title: i18n.t('Check your bridge'),
  detail: i18n.t("Ambire can't follow it anymore. You'll find how it went in Activity.")
})

/**
 * Shows each bridge from the moment it starts until it finishes: on iOS on the Lock Screen and
 * in the Dynamic Island, on Android as an ongoing progress notification. On iOS it is updated
 * from the device only, so while the app is suspended the card keeps its last state; it shows
 * the result the next time the app or a background check runs. On Android the app keeps
 * running while the bridge does, checks it on every tick of the service, and the progress
 * turns into the result, unless the app is open and shows the result itself.
 *
 * Returns the function that stops it.
 */
export const startBridgeLiveActivities = ({
  mainCtrl,
  isAllowed,
  canUseAmbireServers,
  relayer,
  notify,
  onError
}: {
  mainCtrl: MainController
  isAllowed: () => boolean
  /** iOS: whether the relayer may end the cards while the app is closed */
  canUseAmbireServers: () => boolean
  relayer: Pick<NotificationsRelayer, 'postLiveActivity' | 'deleteLiveActivity'>
  /** Posts the result of a bridge whose progress the phone no longer shows */
  notify: (notification: ActivityNotification) => void
  onError: (error: unknown) => void
}) => {
  const liveActivity = LiveActivity
  if (!liveActivity) return () => {}

  const getNetworkName = createNetworkNameGetter(mainCtrl)
  // The status each bridge's card was last given, so every change is sent once
  const shownStatuses = new Map<string, BridgeActivityStatus>()
  // iOS: the push token of each card the relayer may end, and the transaction it follows
  const pushTokens = new Map<string, string>()
  const registeredTxHashes = new Map<string, string>()

  // Registered again when the transaction changes, e.g. after a speed up
  const registerForPushes = (route: SwapAndBridgeActiveRoute) => {
    const routeId = String(route.activeRouteId)
    const token = pushTokens.get(routeId)
    if (!token || registeredTxHashes.get(routeId) === route.userTxHash) return

    const registration = getLiveActivityRegistration(route, token, getNetworkName)
    if (!registration) return
    registeredTxHashes.set(routeId, registration.txHash)
    relayer.postLiveActivity(registration).catch((error) => {
      registeredTxHashes.delete(routeId)
      onError(error)
    })
  }

  // The app ended the card itself, so the relayer has nothing left to do
  const unregisterFromPushes = (routeId: string) => {
    const token = pushTokens.get(routeId)
    pushTokens.delete(routeId)
    if (!token || !registeredTxHashes.delete(routeId)) return
    relayer.deleteLiveActivity(token).catch(onError)
  }

  const showBridge = (route: SwapAndBridgeActiveRoute) => {
    const routeId = String(route.activeRouteId)
    const state = getBridgeActivityState(route, getNetworkName)
    if (!state || shownStatuses.get(routeId) === state.status) return

    if (state.status !== 'progress') {
      shownStatuses.set(routeId, state.status)
      markProgressFinished(routeId)
      unregisterFromPushes(routeId)
      const shouldShowResult =
        androidProgressBridgeIds.has(routeId) && AppState.currentState !== 'active' && isAllowed()
      if (!shouldShowResult || !liveActivity.finish) {
        liveActivity.end(routeId, state).catch(onError)
        return
      }

      liveActivity
        .finish(routeId, state)
        .then((isShown) => {
          if (isShown) return
          const notification = getRouteNotification(route, getNetworkName)
          if (notification) notify(notification)
        })
        .catch(onError)
      return
    }

    // Both platforms start it only from the foreground. Tried again on the next update
    if (AppState.currentState !== 'active' || !isAllowed() || !liveActivity.areEnabled()) return

    shownStatuses.set(routeId, state.status)
    runningProgressIds.add(routeId)
    if (Platform.OS === 'android') androidProgressBridgeIds.add(routeId)
    const { fromChainId, toChainId } = route.route!
    const path = `${getNetworkName(BigInt(fromChainId))} → ${getNetworkName(BigInt(toChainId))}`
    const started =
      Platform.OS === 'ios'
        ? liveActivity.start(routeId, path, state, canUseAmbireServers())
        : liveActivity.start(routeId, path, state)
    started.catch((error) => {
      markProgressFinished(routeId)
      onError(error)
    })
  }

  // A bridge dismissed from its banner is no longer followed, so a card still on "Bridging"
  // would stay up (and keep the Android service running) until the system removes it
  const endRemovedBridges = (activeRoutes: SwapAndBridgeActiveRoute[]) => {
    const activeRouteIds = new Set(activeRoutes.map(({ activeRouteId }) => String(activeRouteId)))
    shownStatuses.forEach((status, routeId) => {
      if (activeRouteIds.has(routeId)) return

      shownStatuses.delete(routeId)
      androidProgressBridgeIds.delete(routeId)
      if (status !== 'progress') return

      markProgressFinished(routeId)
      unregisterFromPushes(routeId)
      liveActivity.end(routeId, getUnknownBridgeState()).catch(onError)
    })
  }

  const showBridges = () => {
    try {
      const { activeRoutes } = mainCtrl.swapAndBridge
      endRemovedBridges(activeRoutes)
      activeRoutes.filter(isBridge).forEach((route) => {
        showBridge(route)
        if (route.routeStatus === 'in-progress') registerForPushes(route)
      })
    } catch (error) {
      onError(error)
    }
  }

  const pushTokenSubscription =
    Platform.OS === 'ios'
      ? liveActivity.addListener('onPushToken', ({ routeId, token }) => {
          pushTokens.set(routeId, token)
          registeredTxHashes.delete(routeId)
          const route = mainCtrl.swapAndBridge.activeRoutes.find(
            ({ activeRouteId }) => String(activeRouteId) === routeId
          )
          if (route?.routeStatus === 'in-progress') registerForPushes(route)
        })
      : null

  // The service ticks while a bridge runs. The controllers' own checks wait on timers set while
  // the app was open, which stop in the background (only later ones fire, see backgroundTimers.ts)
  const tickSubscription =
    Platform.OS === 'android'
      ? liveActivity.addListener('onBackgroundTick', () => {
          if (AppState.currentState === 'active') return
          mainCtrl.swapAndBridge.continuouslyUpdateActiveRoutes().catch(onError)
        })
      : null

  // A card of a bridge the app no longer knows (e.g. one not restored after the app was closed)
  // would stay on "Bridging" until iOS removes it hours later, so it ends once the routes loaded
  const endUnknownBridges = async () => {
    await mainCtrl.swapAndBridge.initialLoadPromise
    const knownRouteIds = new Set(
      mainCtrl.swapAndBridge.activeRoutes.map(({ activeRouteId }) => String(activeRouteId))
    )
    const unknownRouteIds = (liveActivity.getRouteIds?.() ?? []).filter(
      (routeId) => !knownRouteIds.has(routeId)
    )
    await Promise.all(
      unknownRouteIds.map((routeId) => liveActivity.end(routeId, getUnknownBridgeState()))
    )
  }
  endUnknownBridges().catch(onError)

  showBridges()
  const unsubscribeFromRoutes = mainCtrl.swapAndBridge.onUpdate(showBridges)

  return () => {
    tickSubscription?.remove()
    pushTokenSubscription?.remove()
    unsubscribeFromRoutes()
  }
}

/** Tells a transaction apart from a bridge in the native module, which shows both */
const TRANSACTION_PROGRESS_ID_PREFIX = 'transaction-'

const getTransactionProgressState = (): BridgeActivityState => ({
  status: 'progress',
  title: i18n.t('Confirming your transaction'),
  detail: ''
})

/** The pending transactions to show, by progress id. A bridge's own one shows as the bridge */
const getTransactionsToShow = (mainCtrl: MainController) => {
  const bridgeTxnIds = new Set(
    mainCtrl.swapAndBridge.activeRoutes
      .filter(isBridge)
      .map((route) => route.identifiedBy?.identifier)
      .filter(Boolean)
  )

  return new Map(
    [...getPendingOps(mainCtrl.activity.broadcastedButNotConfirmed).values()]
      .filter((op) => !bridgeTxnIds.has(op.identifier))
      .map((op) => [TRANSACTION_PROGRESS_ID_PREFIX + op.id, op])
  )
}

/**
 * Android only: shows each pending transaction as an ongoing progress notification, kept up by
 * the same service as the bridges. The app checks the transaction on every tick of the service,
 * as the controllers' own checks wait on timers set while the app was open, which stop in the
 * background (only the timeouts set there fire, see backgroundTimers.ts). The progress goes away
 * once the transaction is no longer pending, and activityNotifications.ts posts the result.
 *
 * Returns the function that stops it.
 */
export const startTransactionProgress = ({
  mainCtrl,
  isAllowed,
  onError
}: {
  mainCtrl: MainController
  isAllowed: () => boolean
  onError: (error: unknown) => void
}) => {
  const liveActivity = LiveActivity
  if (Platform.OS !== 'android' || !liveActivity) return () => {}

  const getNetworkName = createNetworkNameGetter(mainCtrl)
  const shownProgressIds = new Set<string>()

  const removeFinished = (transactionsToShow: Map<string, unknown>) => {
    shownProgressIds.forEach((progressId) => {
      if (transactionsToShow.has(progressId)) return

      shownProgressIds.delete(progressId)
      markProgressFinished(progressId)
      liveActivity.end(progressId, getTransactionProgressState()).catch(onError)
    })
  }

  const showTransactions = () => {
    try {
      const transactionsToShow = getTransactionsToShow(mainCtrl)
      removeFinished(transactionsToShow)
      // Android starts the service only from the foreground. Tried again on the next update
      if (AppState.currentState !== 'active' || !isAllowed() || !liveActivity.areEnabled()) return

      transactionsToShow.forEach((op, progressId) => {
        if (shownProgressIds.has(progressId)) return

        shownProgressIds.add(progressId)
        runningProgressIds.add(progressId)
        const networkLabel = i18n.t('On {{network}}', { network: getNetworkName(op.chainId) })
        liveActivity
          .start(progressId, networkLabel, getTransactionProgressState())
          .catch((error) => {
            markProgressFinished(progressId)
            onError(error)
          })
      })
    } catch (error) {
      onError(error)
    }
  }

  const tickSubscription = liveActivity.addListener('onBackgroundTick', () => {
    if (AppState.currentState === 'active' || !shownProgressIds.size) return
    mainCtrl.updateAccountsOpsStatuses().catch(onError)
  })

  showTransactions()
  const unsubscribeFromActivity = mainCtrl.activity.onUpdate(showTransactions)

  return () => {
    tickSubscription.remove()
    unsubscribeFromActivity()
  }
}
