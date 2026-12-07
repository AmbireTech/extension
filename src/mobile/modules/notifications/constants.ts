/**
 * What a notification is about. Each one has its own switch in settings and, on Android,
 * its own channel, so it can also be muted from the system settings.
 * - `marketing` (app news and offers, "News and offers" in the app) is the same for every user
 *   and comes from the relayer
 * - `transactions` and `bridges` are posted by the app itself. While Use Ambire servers is on,
 *   the relayer ends a bridge's Live Activity on iOS when the app is closed
 * - `safe` is posted by the app, and while Use Ambire servers is on, also pushed right away by
 *   the relayer, which watches the Safes this phone signs for
 */
export type NotificationCategory = 'marketing' | 'transactions' | 'bridges' | 'safe'

/**
 * The categories the relayer sends to every user. Only these are shared with it when the device
 * is registered. The Safe ones are turned off by sending it no Safes, see `setSafes`.
 */
export const SERVER_NOTIFICATION_CATEGORIES: NotificationCategory[] = ['marketing']

export interface NotificationSettings {
  /** The in-app master switch. The system permission is checked separately */
  isEnabled: boolean
  /**
   * Whether the device may be registered with the relayer. Off keeps everything on the
   * phone, and the server-sent categories are not received.
   */
  useAmbireServers: boolean
  categories: Record<NotificationCategory, boolean>
}

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  isEnabled: false,
  useAmbireServers: true,
  categories: {
    // Includes offers, which need consent (App Store Review Guideline 4.5.4). Notifications are
    // turned on only through NotificationPermissionSheet, which asks for news and offers too
    marketing: true,
    transactions: true,
    bridges: true,
    safe: true
  }
}

/**
 * Set in the notifications storage when the user closes the dashboard banner that offers
 * to turn notifications on. Removed whenever they are turned on, so the banner comes back
 * if they are turned off again.
 */
export const IS_NOTIFICATIONS_BANNER_DISMISSED_STORAGE_KEY = 'isNotificationsBannerDismissed'

/**
 * Carried in every notification's `data`. A server push may set only one of `route` and
 * `url`, and both are validated before they are opened.
 */
export type NotificationData = {
  category?: NotificationCategory
  route?: string
  url?: string
  /** A Safe notification the app posted: the Safe it is about */
  accountAddr?: string
  /** A Safe push from the relayer: the tag that stands for the Safe, see safeTags.ts */
  safeTag?: string
}
