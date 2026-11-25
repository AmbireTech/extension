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
 * Whether the request goes to an Ambire Ice: one is attached and paired with the extension. It
 * must then hold the key (the seed, and passphrase, the key was imported from), else it fails.
 */
const ambireIceHoldsKey = async (ambireIceCtrl: AmbireIceController, key: HdExternalKey) => {
  const devices = (await navigator.usb?.getDevices()) ?? []
  if (!devices.some(isAmbireIceUsbDevice)) {
    // Shows in the extension's error list, to tell "no Ice seen" apart from a wrong wallet
    console.warn('Ambire Ice: none attached and allowed, signing with Trezor Connect', {
      key: key.addr,
      hasWebUsb: !!navigator.usb,
      allowedDevices: devices.map((d) => `${d.manufacturerName} ${d.productName}`)
    })
    return false
  }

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

  // An attached Ice that derives another address is a wrong wallet on it (seed, or the
  // passphrase), not a reason to hand the request to Trezor Connect behind the user's back
  if (response.payload.address.toLowerCase() !== key.addr.toLowerCase()) {
    throw new ExternalSignerError(
      `The Ambire Ice has another wallet open: at ${path} it has ${response.payload.address}, but this key is ${key.addr}. If the key is from a passphrase wallet, turn the passphrase on on the Ice and enter the same passphrase on it; else restore the key's seed on it.`
    )
  }

  return true
}

/**
 * The signer of the `trezor` keys: on an Ambire Ice when one is attached, else through Trezor
 * Connect. A key imported from a Trezor then works on an Ice with the same seed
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
