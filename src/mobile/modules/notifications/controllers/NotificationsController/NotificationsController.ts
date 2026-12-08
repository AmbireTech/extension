import { hexlify, randomBytes } from 'ethers'

import EventEmitter from '@ambire-common/controllers/eventEmitter/eventEmitter'
import { IEventEmitterRegistryController } from '@ambire-common/interfaces/eventEmitter'

import {
  DEFAULT_NOTIFICATION_SETTINGS,
  IS_NOTIFICATIONS_BANNER_DISMISSED_STORAGE_KEY,
  NotificationCategory,
  NotificationSettings,
  SERVER_NOTIFICATION_CATEGORIES
} from '../../constants'

import type { NotificationPermission } from '../../services/nativeNotifications'
import type {
  DeviceRegistration,
  NotificationsInstallation,
  NotificationsRelayer,
  SafesRegistration
} from '../../services/notificationsRelayer'

/** The subset of MMKV the controller uses, so tests can pass an in-memory one */
export interface NotificationsKeyValueStore {
  getString: (key: string) => string | undefined
  set: (key: string, value: string) => void
  remove: (key: string) => void
}

/**
 * - `off`: the device is not registered, by the user's choice or because the phone's settings
 *   block notifications
 * - `no-token`: registration is wanted, but the platform gave no push token
 * - `registered`: the relayer has the device as it is now
 * - `failed`: the last call to the relayer failed. Retried on the next change or app start
 */
export type NotificationsRegistrationStatus = 'off' | 'no-token' | 'registered' | 'failed'

const STORAGE_KEYS = {
  settings: 'settings',
  installation: 'installation',
  /** What the relayer was last sent, so an unchanged registration is not sent again */
  registration: 'registration',
  /** The Safes the relayer was last sent, for the same reason */
  safes: 'safes'
}

const createInstallation = (): NotificationsInstallation => ({
  id: hexlify(randomBytes(16)).slice(2),
  secret: hexlify(randomBytes(32)).slice(2)
})

/**
 * Keeps the notification settings and keeps the relayer's copy of this device in sync with
 * them. The relayer only ever learns the push token, the platform, the app version, the
 * language, the server-sent categories the user turned on and, while Safe signatures is on,
 * the Safes this phone can sign for.
 *
 * Mobile only. Created by the controllerHost.
 */
export class NotificationsController extends EventEmitter {
  settings: NotificationSettings

  registrationStatus: NotificationsRegistrationStatus = 'off'

  /** The phone's permission for notifications. Null until it is read */
  permission: NotificationPermission | null = null

  #store: NotificationsKeyValueStore

  #relayer: NotificationsRelayer

  #getPushToken: () => Promise<string | null>

  #getPermission: () => Promise<NotificationPermission>

  #getLanguage: () => string

  #platform: DeviceRegistration['platform']

  #appVersion: string

  #pushToken: string | null = null

  // The Safes to send while Safe signatures is on. Null until the controllerHost sets them
  #safes: SafesRegistration | null = null

  // Serializes the relayer calls, so a quick on-off-on never lands out of order
  #registrationQueue: Promise<void> = Promise.resolve()

  constructor({
    eventEmitterRegistry,
    store,
    relayer,
    getPushToken,
    getPermission,
    getLanguage,
    platform,
    appVersion
  }: {
    eventEmitterRegistry?: IEventEmitterRegistryController
    store: NotificationsKeyValueStore
    relayer: NotificationsRelayer
    getPushToken: () => Promise<string | null>
    getPermission: () => Promise<NotificationPermission>
    getLanguage: () => string
    platform: DeviceRegistration['platform']
    appVersion: string
  }) {
    super(eventEmitterRegistry)
    this.#store = store
    this.#relayer = relayer
    this.#getPushToken = getPushToken
    this.#getPermission = getPermission
    this.#getLanguage = getLanguage
    this.#platform = platform
    this.#appVersion = appVersion
    this.settings = this.#readSettings()

    // The first sync waits for the permission, so an unknown one doesn't remove the device
    this.#registrationQueue = this.#readPermission()
    this.#queueRegistrationSync()
  }

  /**
   * Whether notifications are on: the user turned them on and the phone's settings don't block
   * them. While blocked, nothing could be seen, so the app acts as if they are off
   */
  get isOn() {
    return this.settings.isEnabled && this.permission === 'granted'
  }

  /** Whether a notification of this category may be posted */
  canPost(category: NotificationCategory) {
    return this.isOn && this.settings.categories[category]
  }

  /**
   * Reads the phone's permission again, as the user may have changed it in the phone's settings
   * or answered the system prompt
   */
  async refreshPermission() {
    const previousPermission = this.permission
    await this.#readPermission()
    if (this.permission !== previousPermission) this.#queueRegistrationSync()
  }

  setEnabled(isEnabled: boolean) {
    if (isEnabled) this.#store.remove(IS_NOTIFICATIONS_BANNER_DISMISSED_STORAGE_KEY)
    this.#saveSettings({ ...this.settings, isEnabled })
  }

  setUseAmbireServers(useAmbireServers: boolean) {
    this.#saveSettings({ ...this.settings, useAmbireServers })
  }

  setCategoryEnabled(category: NotificationCategory, isEnabled: boolean) {
    this.#saveSettings({
      ...this.settings,
      categories: { ...this.settings.categories, [category]: isEnabled }
    })
  }

  /**
   * The Safes this phone can sign for. While Use Ambire servers and Safe signatures are on,
   * the relayer watches them and notifies about their new requests right away
   */
  setSafes(safes: SafesRegistration) {
    if (JSON.stringify(safes) === JSON.stringify(this.#safes)) return

    this.#safes = safes
    this.#queueRegistrationSync()
  }

  /**
   * Whether the relayer notifies about new Safe requests, so the app doesn't post them too.
   * Read from what the relayer was last sent, not from `registrationStatus`, which is `off`
   * until the first sync of an app start and `failed` while the relayer keeps the device.
   */
  get areSafeRequestsNotifiedByRelayer() {
    const sentSafes = this.#readJson<SafesRegistration>(STORAGE_KEYS.safes)
    return (
      !!this.#store.getString(STORAGE_KEYS.registration) &&
      this.settings.categories.safe &&
      !!sentSafes?.safes.length
    )
  }

  onPushTokenChanged(token: string) {
    this.#pushToken = token
    this.#queueRegistrationSync()
  }

  /** Resolves once every queued relayer call has finished. For tests */
  async waitForRegistrationSync() {
    await this.#registrationQueue
  }

  async #readPermission() {
    try {
      const permission = await this.#getPermission()
      if (permission === this.permission) return

      this.permission = permission
      this.emitUpdate()
    } catch (error) {
      this.emitError({
        level: 'silent',
        message: "Couldn't check whether your phone allows notifications.",
        error: error instanceof Error ? error : new Error(String(error))
      })
    }
  }

  #readJson<T>(key: string): T | null {
    const serialized = this.#store.getString(key)
    if (!serialized) return null

    try {
      return JSON.parse(serialized) as T
    } catch (error) {
      console.error(`NotificationsController: unreadable "${key}", using the default`, error)
      return null
    }
  }

  #readSettings(): NotificationSettings {
    const stored = this.#readJson<Partial<NotificationSettings>>(STORAGE_KEYS.settings)
    if (!stored) return DEFAULT_NOTIFICATION_SETTINGS

    // Merged with the defaults, so a category added in a later version starts at its default
    return {
      ...DEFAULT_NOTIFICATION_SETTINGS,
      ...stored,
      categories: { ...DEFAULT_NOTIFICATION_SETTINGS.categories, ...stored.categories }
    }
  }

  #saveSettings(settings: NotificationSettings) {
    this.settings = settings
    this.#store.set(STORAGE_KEYS.settings, JSON.stringify(settings))
    this.emitUpdate()
    this.#queueRegistrationSync()
  }

  #getInstallation(): NotificationsInstallation {
    const stored = this.#readJson<NotificationsInstallation>(STORAGE_KEYS.installation)
    if (stored) return stored

    const installation = createInstallation()
    this.#store.set(STORAGE_KEYS.installation, JSON.stringify(installation))
    return installation
  }

  #setRegistrationStatus(status: NotificationsRegistrationStatus) {
    if (this.registrationStatus === status) return

    this.registrationStatus = status
    this.emitUpdate()
  }

  #queueRegistrationSync() {
    this.#registrationQueue = this.#registrationQueue
      .then(() => this.#syncRegistration())
      .catch((error: Error) => {
        this.#setRegistrationStatus('failed')
        this.emitError({
          level: 'silent',
          message: "Couldn't update your notification settings with Ambire. We'll try again later.",
          error
        })
      })
  }

  async #syncRegistration() {
    // Unknown until read, and removing the device because of that would stop its notifications
    if (this.permission === null) return

    const sentRegistration = this.#readJson<DeviceRegistration>(STORAGE_KEYS.registration)
    const { useAmbireServers, categories } = this.settings

    if (!this.isOn || !useAmbireServers) {
      if (sentRegistration) {
        await this.#relayer.deleteDevice(this.#getInstallation())
        this.#store.remove(STORAGE_KEYS.registration)
        // The relayer deleted the device's Safes with it
        this.#store.remove(STORAGE_KEYS.safes)
      }
      this.#setRegistrationStatus('off')
      return
    }

    if (!this.#pushToken) this.#pushToken = await this.#getPushToken()
    if (!this.#pushToken) {
      this.#setRegistrationStatus('no-token')
      return
    }

    const registration: DeviceRegistration = {
      token: this.#pushToken,
      platform: this.#platform,
      appVersion: this.#appVersion,
      language: this.#getLanguage(),
      categories: SERVER_NOTIFICATION_CATEGORIES.filter((category) => categories[category])
    }

    if (JSON.stringify(registration) !== JSON.stringify(sentRegistration)) {
      await this.#relayer.putDevice(this.#getInstallation(), registration)
      this.#store.set(STORAGE_KEYS.registration, JSON.stringify(registration))
    }
    this.#setRegistrationStatus('registered')
    await this.#syncSafes()
  }

  // A failure doesn't fail the registration: the device still gets its other notifications,
  // and the phone keeps checking its Safes on its own until the next try
  async #syncSafes() {
    if (!this.#safes) return

    const safes = this.settings.categories.safe ? this.#safes : { ...this.#safes, safes: [] }
    const sentSafes = this.#readJson<SafesRegistration>(STORAGE_KEYS.safes)
    if (JSON.stringify(safes) === JSON.stringify(sentSafes)) return

    try {
      await this.#relayer.putSafes(this.#getInstallation(), safes)
      this.#store.set(STORAGE_KEYS.safes, JSON.stringify(safes))
    } catch (error) {
      this.#store.remove(STORAGE_KEYS.safes)
      this.emitError({
        level: 'silent',
        message: "Couldn't turn on instant Safe notifications. We'll try again later.",
        error: error instanceof Error ? error : new Error(String(error))
      })
    }
    this.emitUpdate()
  }

  toJSON() {
    return {
      ...this,
      ...super.toJSON(),
      settings: this.settings,
      registrationStatus: this.registrationStatus,
      permission: this.permission
    }
  }
}

export default NotificationsController
