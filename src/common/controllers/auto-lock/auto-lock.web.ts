import EventEmitter from '@ambire-common/controllers/eventEmitter/eventEmitter'
import { IEventEmitterRegistryController } from '@ambire-common/interfaces/eventEmitter'
import { Storage } from '@ambire-common/interfaces/storage'
import { browser } from '@web/constants/browserapi'

import { AutoLockController as IAutoLockController } from './auto-lock'
import { ALARMS_AUTO_LOCK, AUTO_LOCK_TIMES } from './auto-lock.constants'

export class AutoLockController extends EventEmitter implements IAutoLockController {
  isReady: boolean = false

  #storage: Storage

  #_autoLockTime: AUTO_LOCK_TIMES = AUTO_LOCK_TIMES.never // number in minutes

  get autoLockTime() {
    return this.#_autoLockTime
  }

  set autoLockTime(newValue: AUTO_LOCK_TIMES) {
    this.#_autoLockTime = newValue
    this.#storage.set('autoLockTime', newValue)
    this.emitUpdate()
  }

  #onAutoLock: () => void

  #initialLoadPromise: Promise<void>

  constructor(
    eventEmitterRegistry: IEventEmitterRegistryController,
    onAutoLock: () => void,
    storage: Storage
  ) {
    super(eventEmitterRegistry)
    this.#storage = storage
    this.#onAutoLock = onAutoLock
    browser.alarms.onAlarm.addListener(this.#handleAlarm)
    this.#initialLoadPromise = this.#init()
  }

  async #init(): Promise<void> {
    this.#_autoLockTime = await this.#storage.get('autoLockTime', AUTO_LOCK_TIMES.never)

    this.isReady = true
    this.emitUpdate()
  }

  #handleAlarm = async (alarm: chrome.alarms.Alarm) => {
    if (alarm.name !== ALARMS_AUTO_LOCK) return

    browser.alarms.clear(ALARMS_AUTO_LOCK)
    await this.#initialLoadPromise
    // The browser keeps alarms across restarts, so one set before "Never" was chosen can still fire
    if (this.autoLockTime === AUTO_LOCK_TIMES.never) return

    this.#onAutoLock()
  }

  #resetTimer() {
    browser.alarms.clear(ALARMS_AUTO_LOCK)

    if (!this.autoLockTime) return

    browser.alarms.create(ALARMS_AUTO_LOCK, {
      delayInMinutes: this.autoLockTime,
      periodInMinutes: this.autoLockTime
    })
  }

  setLastActiveTime() {
    this.#resetTimer()
  }

  setAutoLockTime(newValue: AUTO_LOCK_TIMES) {
    this.autoLockTime = newValue
    this.#resetTimer()
  }

  toJSON() {
    return {
      ...this,
      ...super.toJSON(),
      autoLockTime: this.autoLockTime
    }
  }
}

export default AutoLockController
