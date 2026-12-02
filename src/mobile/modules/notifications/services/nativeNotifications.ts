import * as Notifications from 'expo-notifications'

import i18n from '@common/config/localization'
import { isAndroid } from '@common/config/env'

import type { NotificationCategory, NotificationData } from '../constants'

const getChannelName = (category: NotificationCategory) => {
  if (category === 'news') return i18n.t('App news')
  if (category === 'marketing') return i18n.t('Updates and offers')
  if (category === 'bridges') return i18n.t('Swaps and bridges')
  if (category === 'safe') return i18n.t('Safe signatures')

  return i18n.t('Transactions')
}

const CHANNEL_IMPORTANCE: Record<NotificationCategory, Notifications.AndroidImportance> = {
  news: Notifications.AndroidImportance.DEFAULT,
  marketing: Notifications.AndroidImportance.LOW,
  transactions: Notifications.AndroidImportance.HIGH,
  bridges: Notifications.AndroidImportance.HIGH,
  safe: Notifications.AndroidImportance.HIGH
}

/**
 * Shows nothing while the app is open, because the screen already does, and creates one
 * Android channel per category so each can be muted from the system settings. Called
 * once at startup.
 */
export const setUpNotificationPresentation = async () => {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: false,
      shouldShowList: false,
      shouldPlaySound: false,
      shouldSetBadge: false
    })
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
