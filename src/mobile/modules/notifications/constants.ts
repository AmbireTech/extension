/**
 * What a notification is about. Each one has its own switch in settings and, on Android,
 * its own channel, so it can also be muted from the system settings.
 * - `marketing` (app news and offers, "News and offers" in the app) is the same for every user
 *   and comes from the relayer
 * - `transactions`, `bridges` and `safe` are posted by the app itself and never involve the relayer
 */
export type NotificationCategory = 'marketing' | 'transactions' | 'bridges' | 'safe'

/**
 * The categories the relayer sends. Only these are shared with it when the device is
 * registered; what the user chose for the rest never leaves the phone.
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
}
