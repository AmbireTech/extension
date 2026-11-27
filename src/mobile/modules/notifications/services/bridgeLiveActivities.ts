import { requireOptionalNativeModule } from 'expo'
import { AppState } from 'react-native'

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

/** The native module in modules/ambire-live-activity. iOS only */
interface AmbireLiveActivityModule {
  areEnabled: () => boolean
  start: (routeId: string, path: string, state: BridgeActivityState) => Promise<void>
  end: (routeId: string, state: BridgeActivityState) => Promise<void>
}

const LiveActivity = requireOptionalNativeModule<AmbireLiveActivityModule>('AmbireLiveActivity')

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
 * Shows each bridge on the Lock Screen and in the Dynamic Island from the moment it starts
 * until it finishes. Updated from the device only, so while the app is suspended the card
 * keeps its last state; it shows the result the next time the app or a background check runs.
 *
 * Returns the function that stops it. A no-op on Android.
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
      liveActivity.end(routeId, state).catch(onError)
      return
    }

    // iOS starts a Live Activity only from the foreground. Tried again on the next update
    if (AppState.currentState !== 'active' || !isAllowed() || !liveActivity.areEnabled()) return

    shownStatuses.set(routeId, state.status)
    const { fromChainId, toChainId } = route.route!
    const path = `${getNetworkName(BigInt(fromChainId))} → ${getNetworkName(BigInt(toChainId))}`
    liveActivity.start(routeId, path, state).catch(onError)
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
