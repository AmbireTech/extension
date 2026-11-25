/// <reference types="w3c-web-usb" />
import ExternalSignerError from '@ambire-common/classes/ExternalSignerError'
import { HdExternalKey } from '@ambire-common/interfaces/keystore'
import { getHdPathFromTemplate } from '@ambire-common/utils/hdPath'
import type { TrezorControllerInterface } from '@common/modules/hardware-wallet/interfaces/trezorController'
import TrezorSigner from '@common/modules/hardware-wallet/libs/TrezorSigner'

import type AmbireIceController from './AmbireIceController'
import { isAmbireIceUsbDevice } from './constants'
import { getAmbireIcePairing } from './pairingStorage'

/**
 * Whether an Ambire Ice is attached, paired with the extension and holds the key, i.e. the seed
 * the key was imported from (e.g. a Trezor's) is restored on it.
 */
const ambireIceHoldsKey = async (ambireIceCtrl: AmbireIceController, key: HdExternalKey) => {
  const devices = (await navigator.usb?.getDevices()) ?? []
  if (!devices.some(isAmbireIceUsbDevice)) return false

  if (!(await getAmbireIcePairing())) {
    console.warn('Ambire Ice: attached but not paired with the extension, signing with Trezor', {
      key: key.addr
    })
    return false
  }

  const path = getHdPathFromTemplate(key.meta.hdPathTemplate, key.meta.index)
  const response = await ambireIceCtrl.walletSDK.ethereumGetAddress({ path, showOnTrezor: false })
  if (!response.success) {
    throw new ExternalSignerError(
      `The Ambire Ice didn't answer (${response.payload.error}). Unplug it, plug it back in and try again.`
    )
  }

  const holdsKey = response.payload.address.toLowerCase() === key.addr.toLowerCase()
  if (!holdsKey) {
    console.warn('Ambire Ice: attached, but has another seed or passphrase, signing with Trezor', {
      key: key.addr,
      path
    })
  }

  return holdsKey
}

/**
 * The signer of the `trezor` keys: on an Ambire Ice when one is attached and holds the key, else
 * through Trezor Connect. A key imported from a Trezor then works on an Ice with the same seed
 * without importing it again; Trezor Connect itself can't reach the Ice.
 */
const createTrezorKeySigner = (ambireIceCtrl: AmbireIceController) =>
  class TrezorKeySigner extends TrezorSigner {
    #onAmbireIce = false

    protected async selectController(keyTypeController: TrezorControllerInterface) {
      this.#onAmbireIce = await ambireIceHoldsKey(ambireIceCtrl, this.key)

      return this.#onAmbireIce ? ambireIceCtrl : keyTypeController
    }

    protected async waitBeforeDeviceRequest() {
      // No popups to keep apart on the Ice (see `AmbireIceSigner`)
      if (!this.#onAmbireIce) await super.waitBeforeDeviceRequest()
    }
  }

export default createTrezorKeySigner
