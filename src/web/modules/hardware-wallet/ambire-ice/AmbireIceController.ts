/// <reference types="w3c-web-usb" />
import { captureException } from '@common/config/analytics/CrashAnalytics.web'
import type {
  TrezorControllerInterface,
  TrezorWalletSDK
} from '@common/modules/hardware-wallet/interfaces/trezorController'

import AmbireIceThpClient from './AmbireIceThpClient'
import AmbireIceWalletSDK from './AmbireIceWalletSDK'
import { isAmbireIceUsbDevice } from './constants'
import { getAmbireIcePairing, setAmbireIcePairing } from './pairingStorage'
import { AmbireIcePassphraseUi, requestAmbireIcePassphrase } from './passphrasePrompt'

/**
 * The controller of the `ambire` keys (the Ambire Ice). The Ambire Ice runs Trezor's firmware, so its keys
 * are signed for by `TrezorSigner` and retrieved by `TrezorKeyIterator`, but over WebUSB
 * (Trezor's host protocol) instead of Trezor Connect, which doesn't know the device.
 */
class AmbireIceController implements TrezorControllerInterface {
  type = 'ambire'

  unlockedPath: string = ''

  unlockedPathKeyAddr: string = ''

  // The firmware reports Trezor's model (T3T2), so the model is set here
  deviceModel = 'Ice'

  get deviceId() {
    return this.#client.deviceId
  }

  walletSDK: TrezorWalletSDK

  // Nothing to load: the client connects to the device on its first call
  isInitiated = true

  initialLoadPromise = Promise.resolve()

  #client: AmbireIceThpClient

  /** @param passphraseUi The open Ambire pages, where the passphrase of a new session is asked */
  constructor(passphraseUi: AmbireIcePassphraseUi) {
    this.#client = new AmbireIceThpClient({
      getPairing: getAmbireIcePairing,
      onPaired: setAmbireIcePairing,
      getPassphrase: () => requestAmbireIcePassphrase(passphraseUi)
    })
    this.walletSDK = new AmbireIceWalletSDK(this.#client) as unknown as TrezorWalletSDK

    // Unplugging powers the device off, which drops its channel. Registered once for the
    // lifetime of the background, like the controller.
    navigator.usb?.addEventListener('disconnect', this.#onUsbDisconnect)
  }

  #onUsbDisconnect = (event: USBConnectionEvent) => {
    if (isAmbireIceUsbDevice(event.device)) void this.#client.reset()
  }

  cleanUp() {
    this.unlockedPath = ''
    this.unlockedPathKeyAddr = ''
  }

  // Rejects the request the device asks the user to confirm. A request that isn't on the device
  // yet still reaches it. There's no popup to close, unlike with Trezor Connect.
  async signingCleanup() {
    try {
      await this.#client.cancel()
    } catch (error) {
      console.error('Ambire Ice: failed to cancel the request on the device', error)
      captureException(error)
    }
  }
}

export default AmbireIceController
