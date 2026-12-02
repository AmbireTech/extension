import { requireOptionalNativeModule } from 'expo'
import { AppRegistry, AppState, Platform } from 'react-native'

import i18n from '@common/config/localization'

import { createNetworkNameGetter, getRouteNotification } from './activityNotifications'

import type { MainController } from '@ambire-common/controllers/main/main'
import type { SwapAndBridgeActiveRoute } from '@ambire-common/interfaces/swapAndBridge'

type BridgeActivityStatus = 'progress' | 'success' | 'refunded' | 'failure'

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
  start: (routeId: string, path: string, state: BridgeActivityState) => Promise<void>
  end: (routeId: string, state: BridgeActivityState) => Promise<void>
}

const LiveActivity = requireOptionalNativeModule<AmbireLiveActivityModule>('AmbireLiveActivity')

/**
 * Whether the user turned off Live Activities for Ambire in the iOS settings, or refused them
 * when iOS first asked. Apps can't ask for them, only send the user to the settings.
 */
export const areLiveActivitiesTurnedOff = () =>
  Platform.OS === 'ios' && !!LiveActivity && !LiveActivity.areEnabled()

/** Run by the Android service that shows the bridge progress (BridgeProgressService.kt) */
const BRIDGE_PROGRESS_TASK = 'AmbireBridgeProgress'

const runningBridgeIds = new Set<string>()
let finishBridgeProgressTask: (() => void) | null = null

/**
 * The Android service's task. It lasts while a bridge runs, because React Native keeps the
 * JS timers of a backgrounded app running only during such a task, and the controllers need
 * them to keep checking the bridge. Its end stops the service.
 */
export const waitForBridgesToFinish = () =>
  new Promise<void>((resolve) => {
    if (!runningBridgeIds.size) {
      resolve()
      return
    }
    finishBridgeProgressTask = resolve
  })

const markBridgeFinished = (routeId: string) => {
  runningBridgeIds.delete(routeId)
  if (runningBridgeIds.size) return

  finishBridgeProgressTask?.()
  finishBridgeProgressTask = null
}

if (Platform.OS === 'android')
  AppRegistry.registerHeadlessTask(BRIDGE_PROGRESS_TASK, () => waitForBridgesToFinish)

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

/**
 * Shows each bridge from the moment it starts until it finishes: on iOS on the Lock Screen and
 * in the Dynamic Island, on Android as an ongoing progress notification. On iOS it is updated
 * from the device only, so while the app is suspended the card keeps its last state; it shows
 * the result the next time the app or a background check runs. On Android the app keeps
 * running while the bridge does, and the result is posted as a regular notification.
 *
 * Returns the function that stops it.
 */
export const startBridgeLiveActivities = ({
  mainCtrl,
  isAllowed,
  onError
}: {
  mainCtrl: MainController
  isAllowed: () => boolean
  onError: (error: unknown) => void
}) => {
  const liveActivity = LiveActivity
  if (!liveActivity) return () => {}

  const getNetworkName = createNetworkNameGetter(mainCtrl)
  // The status each bridge's card was last given, so every change is sent once
  const shownStatuses = new Map<string, BridgeActivityStatus>()

  const showBridge = (route: SwapAndBridgeActiveRoute) => {
    const routeId = String(route.activeRouteId)
    const state = getBridgeActivityState(route, getNetworkName)
    if (!state || shownStatuses.get(routeId) === state.status) return

    if (state.status !== 'progress') {
      shownStatuses.set(routeId, state.status)
      markBridgeFinished(routeId)
      liveActivity.end(routeId, state).catch(onError)
      return
    }

    // Both platforms start it only from the foreground. Tried again on the next update
    if (AppState.currentState !== 'active' || !isAllowed() || !liveActivity.areEnabled()) return

    shownStatuses.set(routeId, state.status)
    runningBridgeIds.add(routeId)
    const { fromChainId, toChainId } = route.route!
    const path = `${getNetworkName(BigInt(fromChainId))} → ${getNetworkName(BigInt(toChainId))}`
    liveActivity.start(routeId, path, state).catch((error) => {
      markBridgeFinished(routeId)
      onError(error)
    })
  }

  const showBridges = () => {
    try {
      mainCtrl.swapAndBridge.activeRoutes.filter(isBridge).forEach(showBridge)
    } catch (error) {
      onError(error)
    }
  }

  showBridges()
  return mainCtrl.swapAndBridge.onUpdate(showBridges)
}
