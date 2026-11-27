import { useEffect, useRef, useState } from 'react'
import { Linking } from 'react-native'

import { captureException } from '@common/config/analytics/CrashAnalytics'
import useNavigation from '@common/hooks/useNavigation'
import { ROUTES } from '@common/modules/router/constants/common'

import {
  clearLaunchNotificationTap,
  getLaunchNotificationTap,
  NotificationTap,
  subscribeToNotificationTaps
} from '../services/nativeNotifications'

type TapTarget = { tapId: string } & ({ route: string } | { url: string })

/** The screens a notification may open. Anything else in a push is ignored */
const NOTIFICATION_ROUTES = new Set<string>([ROUTES.dashboard])

const getTapTarget = (tap: NotificationTap | null): TapTarget | null => {
  if (!tap?.data || typeof tap.data !== 'object') return null

  const { route, url } = tap.data as { route?: unknown; url?: unknown }
  if (typeof route === 'string' && NOTIFICATION_ROUTES.has(route)) return { tapId: tap.id, route }
  if (typeof url === 'string' && url.startsWith('https://')) return { tapId: tap.id, url }

  return null
}

/**
 * Opens what a tapped notification points to, including the one that launched the app.
 * Held until the wallet is unlocked, so the unlock screen comes first.
 */
const useNotificationTaps = (isUnlocked: boolean) => {
  const { navigate } = useNavigation()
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
    if ('route' in pendingTarget) {
      navigate(pendingTarget.route)
      return
    }

    Linking.openURL(pendingTarget.url).catch((error) => {
      console.error('Notifications: opening the link failed', error)
      captureException(error)
    })
  }, [pendingTarget, isUnlocked, navigate])
}

export default useNotificationTaps
