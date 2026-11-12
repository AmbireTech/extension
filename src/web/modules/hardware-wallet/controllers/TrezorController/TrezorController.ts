import ExternalSignerError from '@ambire-common/classes/ExternalSignerError'
import { ExternalSignerController } from '@ambire-common/interfaces/keystore'
import { UiManager } from '@ambire-common/interfaces/ui'
import {
  getMessageFromTrezorErrorCode,
  getTrezorErrorMessageFromPayload
} from '@ambire-common/libs/trezor/trezor'
import { getHdPathFromTemplate } from '@ambire-common/utils/hdPath'
import { isFirefoxBuild } from '@common/config/env'
import { TREZOR_CONNECT_MANIFEST } from '@common/modules/hardware-wallet/constants/trezor'
import { TrezorWalletSDK } from '@common/modules/hardware-wallet/interfaces/trezorController'
import trezorConnect from '@trezor/connect-webextension'

// Since Connect v10 the Trezor popup is served by the Trezor Suite web app
const TREZOR_CONNECT_POPUP_URL = 'https://suite.trezor.io/web/connect-popup'

/**
 * The local endpoint of the Trezor Suite desktop app that Connect v10 talks to.
 * Hardcoded the same way in `CoreInSuiteDesktop` of `@trezor/connect-web`.
 */
const SUITE_DESKTOP_WS_URL = 'ws://127.0.0.1:21335/connect-ws'
const SUITE_DESKTOP_CHECK_TIMEOUT_MS = 1500

const TREZOR_DEVICE_METHODS: ReadonlyArray<string> = [
  'ethereumGetAddress',
  'ethereumGetPublicKey',
  'ethereumSignTransaction',
  'ethereumSignTypedData',
  'ethereumSignMessage'
] satisfies ReadonlyArray<keyof TrezorWalletSDK>

/** Resolves `true` if the Trezor Suite desktop app accepts a connection. */
const isSuiteDesktopRunning = () =>
  new Promise<boolean>((resolve) => {
    const socket = new WebSocket(SUITE_DESKTOP_WS_URL)
    const finish = (isRunning: boolean) => {
      clearTimeout(timeoutId)
      socket.onopen = null
      socket.onerror = null
      socket.close()
      resolve(isRunning)
    }
    const timeoutId = setTimeout(() => finish(false), SUITE_DESKTOP_CHECK_TIMEOUT_MS)
    socket.onopen = () => finish(true)
    socket.onerror = () => finish(false)
  })

/**
 * Firefox doesn't support `externally_connectable` for web pages, so the
 * Trezor Suite web app can't talk to the extension. When the Trezor Suite
 * desktop app is not running, Connect falls back to Suite Web anyway, which
 * leaves the user on a blank tab with no feedback. So on Firefox, check for
 * Suite Desktop first and fail early with an error the UI can explain.
 * Remove once Trezor handles this case themselves.
 */
const withSuiteDesktopCheck = (sdk: typeof trezorConnect): typeof trezorConnect =>
  new Proxy(sdk, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver)
      if (typeof prop !== 'string' || !TREZOR_DEVICE_METHODS.includes(prop)) return value

      return async (...args: unknown[]) => {
        if (await isSuiteDesktopRunning()) return value.apply(target, args)

        return {
          success: false,
          error: { code: 'Desktop_ConnectionMissing', error: 'Trezor Suite desktop app not found' }
        }
      }
    }
  })

class TrezorController implements ExternalSignerController {
  type = 'trezor'

  unlockedPath: string = ''

  unlockedPathKeyAddr: string = ''

  // Stays 'unknown': since Connect v10 the device events (that were the source
  // for the device model and id) are no longer part of the public API
  deviceModel = 'unknown'

  deviceId = ''

  walletSDK: typeof trezorConnect = isFirefoxBuild
    ? withSuiteDesktopCheck(trezorConnect)
    : trezorConnect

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
