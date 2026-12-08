import * as Notifications from 'expo-notifications'

import i18n from '@common/config/localization'
import { isAndroid } from '@common/config/env'

import type { NotificationCategory, NotificationData } from '../constants'

const getChannelName = (category: NotificationCategory) => {
  if (category === 'marketing') return i18n.t('News and offers')
  if (category === 'bridges') return i18n.t('Swaps and bridges')
  if (category === 'safe') return i18n.t('Safe signatures')

  return i18n.t('Transactions')
}

const CHANNEL_IMPORTANCE: Record<NotificationCategory, Notifications.AndroidImportance> = {
  marketing: Notifications.AndroidImportance.DEFAULT,
  transactions: Notifications.AndroidImportance.HIGH,
  bridges: Notifications.AndroidImportance.HIGH,
  safe: Notifications.AndroidImportance.HIGH
}

const isServerPush = ({ trigger }: Notifications.NotificationRequest) =>
  !!trigger && 'type' in trigger && trigger.type === 'push'

/**
 * While the app is open, shows only the Safe requests the app posts itself, as the screen
 * already shows the rest. The relayer's Safe pushes are hidden then, as they also reach the
 * device that proposed the txn, and the app posts the requests for this device instead.
 * Also creates one Android channel per category so each can be muted from the system
 * settings. Called once at startup.
 */
export const setUpNotificationPresentation = async () => {
  Notifications.setNotificationHandler({
    handleNotification: async ({ request }) => {
      const isSafeRequest = !isServerPush(request) && request.content.data?.category === 'safe'
      return {
        shouldShowBanner: isSafeRequest,
        shouldShowList: isSafeRequest,
        shouldPlaySound: isSafeRequest,
        shouldSetBadge: false
      }
    }
  })

  if (!isAndroid) return

  await Promise.all([
    ...(Object.keys(CHANNEL_IMPORTANCE) as NotificationCategory[]).map((category) =>
      Notifications.setNotificationChannelAsync(category, {
        name: getChannelName(category),
        importance: CHANNEL_IMPORTANCE[category]
      })
    ),
    // The ongoing notification of a running bridge or transaction (modules/ambire-live-activity),
    // silent as it only shows progress. Results come in the `bridges` and `transactions` channels
    Notifications.setNotificationChannelAsync('bridge-progress', {
      name: i18n.t('Transactions and bridges in progress'),
      importance: Notifications.AndroidImportance.LOW
    })
  ])
}

/**
 * The raw APNs or FCM token. Null when the platform can't issue one: before the Firebase
 * config and the APNs entitlement are in the build, or without Google Play services.
 */
export const getPushToken = async (): Promise<string | null> => {
  try {
    const { data } = await Notifications.getDevicePushTokenAsync()
    return typeof data === 'string' ? data : null
  } catch (error) {
    // Expected until the push setup is in the build, so it is not reported
    console.warn('Notifications: no push token', error)
    return null
  }
}

export const subscribeToPushTokenChanges = (onChange: (token: string) => void) => {
  const subscription = Notifications.addPushTokenListener(({ data }) => {
    if (typeof data === 'string') onChange(data)
  })

  return () => subscription.remove()
}

export type NotificationPermission = 'granted' | 'denied' | 'undetermined'

const toPermission = ({
  granted,
  canAskAgain
}: Notifications.NotificationPermissionsStatus): NotificationPermission => {
  if (granted) return 'granted'

  return canAskAgain ? 'undetermined' : 'denied'
}

export const getNotificationPermission = async () =>
  toPermission(await Notifications.getPermissionsAsync())

/** Shows the system prompt. iOS shows it once only, so call it after our own explainer */
export const requestNotificationPermission = async () =>
  toPermission(await Notifications.requestPermissionsAsync())

export const presentLocalNotification = async ({
  title,
  body,
  data
}: {
  title: string
  body: string
  data: NotificationData & { category: NotificationCategory }
}) => {
  await Notifications.scheduleNotificationAsync({
    content: { title, body, data },
    trigger: isAndroid ? { channelId: data.category } : null
  })
}

/**
 * Calls back when a server push about a Safe request arrives while the app is open, with the
 * tag of the Safe it is about (see `tagSafes`), if any. The Safe notifications the app posts
 * itself are skipped, as they come right after a fetch.
 */
export const subscribeToSafeRequestPushes = (onPush: (safeTag: string | null) => void) => {
  const subscription = Notifications.addNotificationReceivedListener(({ request }) => {
    const data = request.content.data
    if (!isServerPush(request) || data?.category !== 'safe') return

    onPush(typeof data.safeTag === 'string' ? data.safeTag : null)
  })

  return () => subscription.remove()
}

/** The ids of the Safe notifications in the system's notification list */
export const getPresentedSafeNotificationIds = async () =>
  (await Notifications.getPresentedNotificationsAsync())
    .filter(({ request }) => request.content.data?.category === 'safe')
    .map(({ request }) => request.identifier)

export interface NotificationTap {
  /** The notification's id, the same for every report of the same tap */
  id: string
  data: unknown
}

const toTap = (response: Notifications.NotificationResponse): NotificationTap => ({
  id: response.notification.request.identifier,
  data: response.notification.request.content.data
})

/** The tap that opened the app from closed, if any. Stays until cleared */
export const getLaunchNotificationTap = (): NotificationTap | null => {
  const response = Notifications.getLastNotificationResponse()
  return response ? toTap(response) : null
}

export const clearLaunchNotificationTap = () => Notifications.clearLastNotificationResponse()

export const subscribeToNotificationTaps = (onTap: (tap: NotificationTap) => void) => {
  const subscription = Notifications.addNotificationResponseReceivedListener((response) =>
    onTap(toTap(response))
  )

  return () => subscription.remove()
}
