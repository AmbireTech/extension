/**
 * What a notification is about. Each one has its own switch in settings and, on Android,
 * its own channel, so it can also be muted from the system settings.
 * - `news` and `marketing` are the same for every user and come from the relayer
 * - `transactions` is posted by the app itself and never involves the relayer
 */
export type NotificationCategory = 'news' | 'marketing' | 'transactions'

export const NOTIFICATION_CATEGORIES: NotificationCategory[] = ['news', 'marketing', 'transactions']

/**
 * The categories the relayer sends. Only these are shared with it when the device is
 * registered; what the user chose for the rest never leaves the phone.
 */
export const SERVER_NOTIFICATION_CATEGORIES: NotificationCategory[] = ['news', 'marketing']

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
    news: true,
    // Promotional pushes need explicit consent (App Store Review Guideline 4.5.4)
    marketing: false,
    transactions: true
  }
}

/**
 * Carried in every notification's `data`. A server push may set only one of `route` and
 * `url`, and both are validated before they are opened.
 */
export type NotificationData = {
  category?: NotificationCategory
  route?: string
  url?: string
}
