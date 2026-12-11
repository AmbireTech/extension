/* eslint-disable @typescript-eslint/no-floating-promises */
import { nanoid } from 'nanoid'
import EventEmitter from '@ambire-common/controllers/eventEmitter/eventEmitter'
import { IEventEmitterRegistryController } from '@ambire-common/interfaces/eventEmitter'
import { Storage } from '@ambire-common/interfaces/storage'
import { CRASH_ANALYTICS_ENABLED_DEFAULT } from '@common/config/analytics/CrashAnalytics.web'
import { APP_VERSION } from '@common/config/env'
import {
  CRASH_ANALYTICS_ENABLED_STORAGE_KEY,
  CRASH_REPORT_ID_STORAGE_KEY
} from '@common/constants/crashAnalytics'
import { DEFAULT_THEME } from '@common/styles/theme/types'
import { ThemeType } from '@common/styles/themeConfig'
import { DEFAULT_LOG_LEVEL, LOG_LEVELS, setLoggerInstanceLogLevel } from '@common/utils/logger'
import { browser, isSafari } from '@web/constants/browserapi'
import { applyPanelMode } from '@web/extension-services/background/webapi/panel'

import { WalletStateController as IWalletStateController } from './wallet-state'

export type AvatarType = 'blockies' | 'jazzicons' | 'polycons' | 'ens'

export class WalletStateController extends EventEmitter implements IWalletStateController {
  isReady: boolean = false

  isPinned: boolean = false

  #isPinnedTimeout: ReturnType<typeof setTimeout> | undefined = undefined

  #isSetupComplete: boolean = false

  isPrivacyModeEnabled: boolean = false

  isSidePanelModeEnabled: boolean = false

  /** Whether the wallet shows browser notifications, like the one after a transaction is sent */
  areNotificationsEnabled: boolean = true

  themeType: ThemeType = DEFAULT_THEME

  avatarType: AvatarType = 'jazzicons'

  logLevel: LOG_LEVELS = DEFAULT_LOG_LEVEL

  crashAnalyticsEnabled: boolean = CRASH_ANALYTICS_ENABLED_DEFAULT

  /**
   * The random id that tags this install's crash reports, so support can find them when the user
   * shares it. It is null while crash analytics is off, and it changes each time it is turned on.
   */
  crashReportId: string | null = null

  // Holds the initial load promise, so that one can wait until it completes
  initialLoadPromise: Promise<void>

  extensionVersion: string = APP_VERSION

  #storage: Storage

  #onLogLevelUpdateCallback: (logLevel: LOG_LEVELS) => Promise<void>

  get isSetupComplete() {
    return this.#isSetupComplete
  }

  set isSetupComplete(newValue: boolean) {
    this.#isSetupComplete = newValue
    this.#storage.set('isSetupComplete', newValue)
    this.emitUpdate()
  }

  constructor({
    eventEmitterRegistry,
    onLogLevelUpdateCallback,
    storage
  }: {
    eventEmitterRegistry: IEventEmitterRegistryController
    onLogLevelUpdateCallback: (logLevel: LOG_LEVELS) => Promise<void>
    storage: Storage
  }) {
    super(eventEmitterRegistry)

    this.#storage = storage
    this.#onLogLevelUpdateCallback = onLogLevelUpdateCallback
    this.initialLoadPromise = this.#init()
  }

  async #init(): Promise<void> {
    try {
      this.#isSetupComplete = await this.#storage.get('isSetupComplete', false)
      this.themeType = (await this.#storage.get('themeType', DEFAULT_THEME)) as ThemeType
      this.avatarType = (await this.#storage.get('avatarType', this.avatarType)) as AvatarType
      this.isPrivacyModeEnabled = await this.#storage.get(
        'isPrivacyModeEnabled',
        this.isPrivacyModeEnabled
      )
      this.isSidePanelModeEnabled = await this.#storage.get(
        'isSidePanelModeEnabled',
        this.isSidePanelModeEnabled
      )
      this.areNotificationsEnabled = await this.#storage.get(
        'areNotificationsEnabled',
        this.areNotificationsEnabled
      )

      this.isPinned = await this.#checkIsPinned()
      if (!this.isPinned) this.#initContinuousCheckIsPinned()

      this.logLevel = (await this.#storage.get('logLevel', this.logLevel)) as LOG_LEVELS
      if (this.logLevel !== DEFAULT_LOG_LEVEL) setLoggerInstanceLogLevel(this.logLevel)

      this.crashAnalyticsEnabled = await this.#storage.get(
        CRASH_ANALYTICS_ENABLED_STORAGE_KEY,
        this.crashAnalyticsEnabled
      )
      this.crashReportId = await this.#storage.get(CRASH_REPORT_ID_STORAGE_KEY, null)
      // Installs that had crash analytics on before the id existed get theirs here
      if (this.crashAnalyticsEnabled && !this.crashReportId) {
        this.crashReportId = nanoid()
        await this.#persistCrashReportId()
      }
    } catch (error) {
      // The settings that didn't load keep their defaults. The controller is still marked ready
      // below, as views wait for that (e.g. the side panel shows the splash until then).
      this.emitError({
        message: "Some of your settings couldn't be loaded, so their defaults are used for now.",
        level: 'major',
        error: error as Error
      })
    } finally {
      // Also when the settings didn't load, so the toolbar action matches the mode the wallet uses
      // instead of keeping the one the browser remembers from the last session
      await applyPanelMode(this.isSidePanelModeEnabled)

      this.isReady = true
      this.emitUpdate()
    }
  }

  async #checkIsPinned() {
    if (isSafari()) return false

    try {
      const userSettings = await browser.action.getUserSettings()
      return (userSettings.isOnToolbar as boolean) || false
    } catch (error) {
      return false
    }
  }

  async #initContinuousCheckIsPinned() {
    const isPinned = await this.#checkIsPinned()

    if (isPinned) {
      this.isPinned = true
      !!this.#isPinnedTimeout && clearTimeout(this.#isPinnedTimeout)
      this.emitUpdate()

      return
    }

    this.#isPinnedTimeout = setTimeout(this.#initContinuousCheckIsPinned.bind(this), 1000)
  }

  setIsSetupComplete(isSetupComplete: boolean) {
    this.#isSetupComplete = isSetupComplete
  }

  async setThemeType(type: ThemeType) {
    this.themeType = type
    await this.#storage.set('themeType', type)

    this.emitUpdate()
  }

  async setAvatarType(type: AvatarType) {
    this.avatarType = type
    await this.#storage.set('avatarType', type)

    this.emitUpdate()
  }

  async setLogLevel(nextLogLevel: LOG_LEVELS) {
    this.logLevel = nextLogLevel
    setLoggerInstanceLogLevel(nextLogLevel)
    await this.#storage.set('logLevel', nextLogLevel)
    await this.#onLogLevelUpdateCallback(nextLogLevel)

    this.emitUpdate()
  }

  async #persistCrashReportId() {
    if (!this.crashReportId) {
      await this.#storage.remove(CRASH_REPORT_ID_STORAGE_KEY)
      return
    }

    await this.#storage.set(CRASH_REPORT_ID_STORAGE_KEY, this.crashReportId)
  }

  async setCrashAnalytics(enabled: boolean) {
    this.crashAnalyticsEnabled = enabled
    // Turning it on always gives a new id, so toggling off and on resets it
    this.crashReportId = enabled ? nanoid() : null
    this.emitUpdate()

    await this.#storage.set(CRASH_ANALYTICS_ENABLED_STORAGE_KEY, enabled)
    await this.#persistCrashReportId()
  }

  async togglePrivacyMode() {
    this.isPrivacyModeEnabled = !this.isPrivacyModeEnabled
    await this.#storage.set('isPrivacyModeEnabled', this.isPrivacyModeEnabled)
    this.emitUpdate()
  }

  async setSidePanelModeEnabled(enabled: boolean) {
    this.isSidePanelModeEnabled = enabled
    await this.#storage.set('isSidePanelModeEnabled', enabled)
    await applyPanelMode(enabled)

    this.emitUpdate()
  }

  async setAreNotificationsEnabled(enabled: boolean) {
    this.areNotificationsEnabled = enabled
    await this.#storage.set('areNotificationsEnabled', enabled)

    this.emitUpdate()
  }

  toJSON() {
    return {
      ...this,
      ...super.toJSON(),
      isPinned: this.isPinned,
      isSetupComplete: this.isSetupComplete
    }
  }
}
