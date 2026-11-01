import ExternalSignerError from '@ambire-common/classes/ExternalSignerError'
import { ExternalSignerController } from '@ambire-common/interfaces/keystore'
import { UiManager } from '@ambire-common/interfaces/ui'
import {
  getMessageFromTrezorErrorCode,
  getTrezorErrorMessageFromPayload
} from '@ambire-common/libs/trezor/trezor'
import { getHdPathFromTemplate } from '@ambire-common/utils/hdPath'
import { TREZOR_CONNECT_MANIFEST } from '@common/modules/hardware-wallet/constants/trezor'
import { TrezorWalletSDK } from '@common/modules/hardware-wallet/interfaces/trezorController'
import trezorConnect, { DeviceState, TrezorConnect } from '@trezor/connect-webextension'

/**
 * In builds with `AMBIRE_ICE=true`, an Ambire Ice (Trezor firmware on Ambire's board, which
 * Trezor Connect doesn't know) signs for `trezor` keys over WebUSB when it's plugged in. The
 * `process.env.AMBIRE_ICE` check is inlined at build time, so builds without it leave the
 * module (and the Trezor packages it pulls into the background) out entirely.
 */
const wrapWithAmbireIceIfEnabled = (sdk: TrezorWalletSDK): TrezorWalletSDK => {
  // Kept as a constant condition around the `require` (no early return), which is what lets
  // webpack drop the dead branch with its dependency
  if (process.env.AMBIRE_ICE === 'true') {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const ambireIceModule = require('@web/modules/hardware-wallet/ambire-ice/createAmbireIceAwareTrezorSDK')
      return ambireIceModule.default(sdk)
    } catch (error) {
      // E.g. a LavaMoat build whose policy doesn't cover the Trezor packages the module
      // imports. Trezor keeps working through Trezor Connect, only the Ambire Ice doesn't.
      console.error('TrezorController: failed to load the Ambire Ice support', error)
    }
  }

  return sdk
}

export type {
  EthereumTransaction,
  EthereumTransactionEIP1559,
  TrezorConnect
} from '@trezor/connect-webextension'

class TrezorController implements ExternalSignerController {
  type = 'trezor'

  unlockedPath: string = ''

  unlockedPathKeyAddr: string = ''

  deviceModel = 'unknown'

  deviceId = ''

  #trezorConnect: TrezorConnect = trezorConnect

  /**
   * What `TrezorSigner` and `TrezorKeyIterator` call: Trezor Connect, which in builds with
   * `AMBIRE_ICE=true` hands the calls to a plugged in Ambire Ice instead
   * (see `wrapWithAmbireIceIfEnabled`)
   */
  walletSDK: TrezorWalletSDK = wrapWithAmbireIceIfEnabled(trezorConnect)

  // Trezor SDK gets initiated once (upon extension start) and never unloaded
  isInitiated = false

  // Holds the initial load promise, so that one can wait until it completes
  initialLoadPromise

  #windowManager: UiManager['window']

  /**
   * Trezor Connect runs its core in a new popup for every call, so it forgets
   * the device session (where the device caches the entered passphrase) once
   * the popup closes. It persists the session in its own storage, but drops it
   * in some cases, e.g. when a popup opens before the Trezor is plugged in, and
   * then the next call asks for the passphrase again. Keeping the state here
   * (in memory only, per key, since different keys can belong to different
   * passphrases) and passing it back on every call resumes that session.
   */
  #deviceStateByKeyAddr = new Map<string, DeviceState>()

  constructor(windowManager: UiManager['window']) {
    this.#windowManager = windowManager

    this.#trezorConnect.on('DEVICE_EVENT', (event: any) => {
      if (event?.payload?.name) {
        this.deviceModel = event.payload.name.replace(/^Trezor\s*/, '').trim()
      }

      if (event?.payload?.id) {
        this.deviceId = event.payload.id
      }
    })

    this.initialLoadPromise = this.#init()
  }

  async #init() {
    try {
      await this.#trezorConnect.init({
        manifest: TREZOR_CONNECT_MANIFEST,
        lazyLoad: true,
        popup: true
      })
      this.isInitiated = true
    } catch (error) {
      console.error('TrezorController: failed to init the Trezor SDK', error)
    }
  }

  cleanUp() {
    this.unlockedPath = ''
    this.unlockedPathKeyAddr = ''
  }

  getDeviceState(keyAddr: string) {
    return this.#deviceStateByKeyAddr.get(keyAddr)
  }

  setDeviceState(keyAddr: string, state: DeviceState | null) {
    if (!state) {
      this.#deviceStateByKeyAddr.delete(keyAddr)
      return
    }

    this.#deviceStateByKeyAddr.set(keyAddr, state)
  }

  async signingCleanup() {
    try {
      this.#trezorConnect.cancel()
      await this.#windowManager.closePopupWithUrl('https://connect.trezor.io/9/popup.html')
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
          response.payload.code,
          getTrezorErrorMessageFromPayload(response.payload)
        )
      )
    }

    this.unlockedPath = response.payload.serializedPath
    this.unlockedPathKeyAddr = response.payload.address

    return 'JUST_UNLOCKED'
  }
}

export default TrezorController
