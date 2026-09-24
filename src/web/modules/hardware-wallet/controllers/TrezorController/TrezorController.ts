import ExternalSignerError from '@ambire-common/classes/ExternalSignerError'
import { ExternalSignerController } from '@ambire-common/interfaces/keystore'
import { UiManager } from '@ambire-common/interfaces/ui'
import {
  getMessageFromTrezorErrorCode,
  getTrezorErrorMessageFromPayload
} from '@ambire-common/libs/trezor/trezor'
import { getHdPathFromTemplate } from '@ambire-common/utils/hdPath'
import { TREZOR_CONNECT_MANIFEST } from '@common/modules/hardware-wallet/constants/trezor'
import trezorConnect from '@trezor/connect-webextension'

// Since Connect v10 the Trezor popup is served by the Trezor Suite web app
const TREZOR_CONNECT_POPUP_URL = 'https://suite.trezor.io/web/connect-popup'

class TrezorController implements ExternalSignerController {
  type = 'trezor'

  unlockedPath: string = ''

  unlockedPathKeyAddr: string = ''

  // Stays 'unknown': since Connect v10 the device events (that were the source
  // for the device model and id) are no longer part of the public API
  deviceModel = 'unknown'

  deviceId = ''

  walletSDK: typeof trezorConnect = trezorConnect

  // Trezor SDK gets initiated once (upon extension start) and never unloaded
  isInitiated = false

  // Holds the initial load promise, so that one can wait until it completes
  initialLoadPromise

  #windowManager: UiManager['window']

  constructor(windowManager: UiManager['window']) {
    this.#windowManager = windowManager

    this.initialLoadPromise = this.#init()
  }

  async #init() {
    try {
      await this.walletSDK.init({ manifest: TREZOR_CONNECT_MANIFEST })
      this.isInitiated = true
    } catch (error) {
      console.error('TrezorController: failed to init the Trezor SDK', error)
    }
  }

  cleanUp() {
    this.unlockedPath = ''
    this.unlockedPathKeyAddr = ''
  }

  async signingCleanup() {
    try {
      this.walletSDK.cancel()
      await this.#windowManager.closePopupWithUrl(TREZOR_CONNECT_POPUP_URL)
    } catch (e) {
      console.error('Error while removing Trezor window', e)
    }
  }

  isUnlocked(path?: string, expectedKeyOnThisPath?: string) {
    // If no path or expected key is provided, just check if there is any
    // unlocked path, that's a valid case when retrieving accounts for import.
    if (!path || !expectedKeyOnThisPath) {
      return !!(this.unlockedPath && this.unlockedPathKeyAddr)
    }

    // Make sure it's unlocked with the right path and with the right key,
    // otherwise - treat as not unlocked.
    return this.unlockedPathKeyAddr === expectedKeyOnThisPath && this.unlockedPath === path
  }

  async unlock(path: ReturnType<typeof getHdPathFromTemplate>, expectedKeyOnThisPath?: string) {
    if (this.isUnlocked(path, expectedKeyOnThisPath)) {
      return 'ALREADY_UNLOCKED'
    }

    const response = await this.walletSDK.ethereumGetAddress({
      path,
      // Do not use this validation option, because if the expected key is not
      // on this path, the Trezor displays a not very user friendly error
      // "Addresses do not match" in the Trezor popup. That might cause
      // confusion. And we can't display a better message until the user
      // closes the Trezor popup and we get the response from the Trezor.
      // address: expectedKeyOnThisPath,
      showOnTrezor: false // prioritize having less steps for the user
    })

    if (!response.success) {
      throw new ExternalSignerError(
        getMessageFromTrezorErrorCode(
          response.error.code,
          getTrezorErrorMessageFromPayload(response.error)
        )
      )
    }

    this.unlockedPath = response.payload.serializedPath
    this.unlockedPathKeyAddr = response.payload.address

    return 'JUST_UNLOCKED'
  }
}

export default TrezorController
