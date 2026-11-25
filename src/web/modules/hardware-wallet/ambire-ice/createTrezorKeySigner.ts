/// <reference types="w3c-web-usb" />
import ExternalSignerError from '@ambire-common/classes/ExternalSignerError'
import { HdExternalKey } from '@ambire-common/interfaces/keystore'
import { getHdPathFromTemplate } from '@ambire-common/utils/hdPath'
import type { TrezorControllerInterface } from '@common/modules/hardware-wallet/interfaces/trezorController'
import TrezorSigner from '@common/modules/hardware-wallet/libs/TrezorSigner'

import { browser } from '@web/constants/browserapi'
import { WEB_ROUTES } from '@common/modules/router/constants/common'

import type AmbireIceController from './AmbireIceController'
import { AMBIRE_ICE_PAIRING_REQUIRED } from './AmbireIceThpClient'
import { isAmbireIceUsbDevice } from './constants'
import { getAmbireIcePairing } from './pairingStorage'

/**
 * Opens the Ambire Ice's connect page in a tab and fails the signing, which the user repeats
 * once connected. Only a page can ask the browser for a USB device (on a click) and take the
 * pairing code the device shows; the background can do neither.
 */
const connectInTab = async (key: HdExternalKey, reason: string): Promise<never> => {
  console.warn('Ambire Ice: opening its connect page', { key: key.addr, reason })
  await browser.tabs.create({
    url: browser.runtime.getURL(
      `tab.html#/${WEB_ROUTES.ambireIceConnect}?isReauthorization=true`
    )
  })
  throw new ExternalSignerError(
    `${reason} Connect it in the tab that just opened, then sign again.`
  )
}

/**
 * Whether the request goes to an Ambire Ice: one is attached and allowed. It must then be paired
 * (else the pairing page opens) and hold the key (the seed, and passphrase, the key was imported
 * from), else the signing fails.
 */
const ambireIceHoldsKey = async (ambireIceCtrl: AmbireIceController, key: HdExternalKey) => {
  const devices = (await navigator.usb?.getDevices()) ?? []
  const hasUsedAnIce = !!(await getAmbireIcePairing())
  if (!devices.some(isAmbireIceUsbDevice)) {
    // A browser that has never used an Ice keeps signing its Trezor keys with Trezor Connect
    if (!hasUsedAnIce) return false

    // The browser lets Ambire use only the devices picked in its USB prompt (another Ice, or
    // none yet), or the Ice is unplugged
    return connectInTab(key, "Ambire can't reach your Ambire Ice.")
  }

  // Trezor Connect can't reach an Ice, so an unpaired one gets paired, not skipped
  if (!hasUsedAnIce) {
    return connectInTab(key, 'Your Ambire Ice needs to be paired with this browser once.')
  }

  const path = getHdPathFromTemplate(key.meta.hdPathTemplate, key.meta.index)
  const response = await ambireIceCtrl.walletSDK.ethereumGetAddress({ path, showOnTrezor: false })
  // Stored credentials the device no longer knows (e.g. it was wiped since)
  // The SDK's error codes are Trezor Connect's type, which doesn't list the Ice's own
  const errorCode = response.success ? undefined : (response.payload.code as string | undefined)
  if (errorCode === AMBIRE_ICE_PAIRING_REQUIRED) {
    return connectInTab(key, 'Your Ambire Ice needs to be paired with this browser again.')
  }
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
