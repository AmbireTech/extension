import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { AppState } from 'react-native'

import { NavigateOptions } from '@ambire-common/interfaces/ui'
import { ControllersMiddlewareContext } from '@common/contexts/controllersMiddlewareContext'
import { ControllerStoreContext } from '@common/contexts/controllerStoreContext'
import useCacheDashboardBalance from '@common/hooks/useCacheDashboardBalance'
import useIsAppFocused from '@common/hooks/useIsAppFocused'
import useNavigation from '@common/hooks/useNavigation'
import useRoute from '@common/hooks/useRoute'
import { ROUTES } from '@common/modules/router/constants/common'
import {
  MAX_VIEW_ROUTE_SYNC_ATTEMPTS,
  VIEW_ROUTE_SYNC_RE_ASK_INTERVAL
} from '@common/modules/router/constants/viewRouteSync'
import { toAbsoluteRoute } from '@common/modules/router/helpers/helpers'
import eventBus from '@common/services/event/eventBus'
import { Action, MethodAction } from '@common/types/actions'
import {
  MOBILE_CRITICAL_CONTROLLERS,
  MOBILE_DEFERRED_CONTROLLERS
} from '@mobile/constants/criticalControllers'
import { MOBILE_VIEW_ID } from '@mobile/constants/ui'
import useBootProfileReport from '@mobile/hooks/useBootProfileReport'
import useDappsControllerHelpers from '@mobile/hooks/useDappsControllerHelpers'
import useRequestsControllerHelpers from '@mobile/hooks/useRequestsControllerHelpers'
import useSelectedAccountControllerHelpers from '@mobile/hooks/useSelectedAccountControllerHelpers'
import { WebViewWorker, WebViewWorkerRef } from '@mobile/modules/webview/services/WebViewWorker'
import {
  addAppView,
  dispatchToControllers,
  initControllerHost
} from '@mobile/services/controllerHost'
import { CONTROLLER_HOST_CONFIG } from '@mobile/services/controllerHost/config'
import { shouldShowMigrationOnboarding } from '@mobile/services/legacyMigration/legacyMigration'

export const ControllersMiddlewareProvider: React.FC<{
  children: React.ReactNode
}> = ({ children }) => {
  const { controllerStore, stateSubscriptionManager } = useContext(ControllerStoreContext)
  const webviewRef = useRef<WebViewWorkerRef>(null)
  const route = useRoute()
  const isFocused = useIsAppFocused()
  const { navigate } = useNavigation()
  const [isWorkerReady, setIsWorkerReady] = useState(false)
  const isOnRootRoute = !route.pathname || route.pathname === '/'

  const dispatch = useCallback((action: MethodAction | Action) => {
    dispatchToControllers(action)
  }, [])

  // Boot profiling only. Goes to the worker directly rather than through `dispatch`,
  // which reaches the controllers in this realm and not the WebView.
  const flushWorkerBootProfile = useCallback(() => !!webviewRef.current?.flushBootProfile(), [])

  // The controllers are authoritative for routing: they send the route to go to and whether the
  // view may be moved at all, so nothing is second-guessed here.
  const handleNavigate = useCallback(
    ({ route: nextRoute, options }: { route: string; options?: NavigateOptions }) => {
      // The initial navigation, or a retry of it, can arrive after the user has already moved on.
      // Honouring it then would throw them back to where the app started.
      if (options?.isInitialNavigation && !isOnRootRoute) return

      // Users updating from the legacy v1 app land on the migration onboarding (once) before the
      // get-started screen, so they understand why their data is gone and can back up their v1
      // email accounts.
      const destination =
        nextRoute === ROUTES.getStarted && shouldShowMigrationOnboarding()
          ? ROUTES.migrationOnboarding
          : nextRoute

      // Don't navigate if already there
      if (`${route.pathname}${route.search}` === toAbsoluteRoute(destination)) return

      navigate(destination, options)
    },
    [route.pathname, route.search, navigate, isOnRootRoute]
  )

  // Follow where the controllers send the app. Registered before the effect that boots the
  // worker, because registering the view is what triggers the first navigation and the worker
  // only starts from that effect.
  useEffect(() => {
    eventBus.addEventListener('navigate', handleNavigate)

    return () => eventBus.removeEventListener('navigate', handleNavigate)
  }, [handleNavigate])

  // Report which controllers currently have an active subscriber so the controller
  // host can skip serializing the state of controllers no screen is displaying.
  // The SubscriptionManager fires on every first-subscribe /
  // last-unsubscribe; a single screen transition can mount/unmount many hooks at
  // once, so we coalesce to one dispatch per tick using the latest reported set.
  // Critical controllers are always included — they gate unlock/route readiness
  // and must never be suppressed.
  useEffect(() => {
    let latestSubscribed: string[] = []
    let flushHandle: ReturnType<typeof setImmediate> | null = null

    const flush = () => {
      flushHandle = null
      const controllers = Array.from(
        new Set<string>([...MOBILE_CRITICAL_CONTROLLERS, ...latestSubscribed])
      )
      dispatch({ type: 'SET_SUBSCRIBED_CONTROLLERS', params: { controllers } })
    }

    stateSubscriptionManager.setOnSubscribedControllersChange((ids) => {
      latestSubscribed = ids
      if (flushHandle) return
      flushHandle = setImmediate(flush)
    })

    return () => {
      stateSubscriptionManager.setOnSubscribedControllersChange(undefined)
      if (flushHandle) clearImmediate(flushHandle)
    }
  }, [stateSubscriptionManager, dispatch])

  useEffect(() => {
    const ctrlsNames = initControllerHost(CONTROLLER_HOST_CONFIG)

    // Webview has no controllers now
    // void webviewRef.current?.init(CONTROLLER_HOST_CONFIG)

    controllerStore.init(
      ctrlsNames as any[],
      MOBILE_CRITICAL_CONTROLLERS,
      () => {
        dispatch({ type: 'INIT_ALL_CONTROLLERS', params: { controllers: ctrlsNames as any[] } })
      },
      MOBILE_DEFERRED_CONTROLLERS
    )
    setIsWorkerReady(true)
  }, [controllerStore, dispatch])

  // Not in initControllerHost, as a background wake-up builds the controllers without showing
  // the app. iOS mounts the screen even then, so the view is added once the app is shown
  useEffect(() => {
    if (AppState.currentState === 'active') {
      addAppView()
      return
    }

    const subscription = AppState.addEventListener('change', (appState) => {
      if (appState !== 'active') return
      subscription.remove()
      addAppView()
    })
    return () => subscription.remove()
  }, [])

  // Ask again while there is still nothing on screen, in case the navigation sent when the view
  // registered never arrived. Only once the worker is up, because it drops anything dispatched
  // before that and the attempt would be spent for nothing.
  useEffect(() => {
    if (!isWorkerReady || !isOnRootRoute) return

    let attempts = 0
    let reAskTimeout: ReturnType<typeof setTimeout>

    const askForRoute = () => {
      if (attempts >= MAX_VIEW_ROUTE_SYNC_ATTEMPTS) return
      attempts += 1

      dispatch({ type: 'SYNC_VIEW_ROUTE', params: { id: MOBILE_VIEW_ID } })

      reAskTimeout = setTimeout(askForRoute, VIEW_ROUTE_SYNC_RE_ASK_INTERVAL)
    }

    askForRoute()

    return () => clearTimeout(reAskTimeout)
  }, [isWorkerReady, isOnRootRoute, dispatch])

  useEffect(() => {
    const { pathname = '/', search = '' } = route
    const searchParams = new URLSearchParams(search)
    const searchParamsFormatted = Object.fromEntries(searchParams.entries())

    dispatch({
      type: 'UPDATE_UI_VIEW_ROUTE',
      params: {
        id: MOBILE_VIEW_ID,
        route: pathname.startsWith('/') ? pathname.slice(1) : pathname,
        searchParams: searchParamsFormatted
      }
    })
  }, [route.pathname, route.search, dispatch])

  useEffect(() => {
    if (!isFocused) return
    dispatch({ type: 'SET_VIEW_FOCUS', params: { id: MOBILE_VIEW_ID } })
  }, [isFocused, dispatch])

  useRequestsControllerHelpers(dispatch)
  useDappsControllerHelpers(dispatch)
  useCacheDashboardBalance()
  useSelectedAccountControllerHelpers()
  useBootProfileReport(flushWorkerBootProfile)

  return (
    <ControllersMiddlewareContext.Provider value={useMemo(() => ({ dispatch }), [dispatch])}>
      <WebViewWorker ref={webviewRef} />
      {children}
    </ControllersMiddlewareContext.Provider>
  )
}
