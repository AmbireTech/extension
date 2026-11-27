/// <reference types="w3c-web-usb" />
import ExternalSignerError from '@ambire-common/classes/ExternalSignerError'
import { HdExternalKey } from '@ambire-common/interfaces/keystore'
import { getHdPathFromTemplate } from '@ambire-common/utils/hdPath'
import shortenAddress from '@ambire-common/utils/shortenAddress'
import type { TrezorControllerInterface } from '@common/modules/hardware-wallet/interfaces/trezorController'
import TrezorSigner from '@common/modules/hardware-wallet/libs/TrezorSigner'

import type AmbireIceController from './AmbireIceController'
import { AMBIRE_ICE_PAIRING_REQUIRED } from './AmbireIceThpClient'
import { requestAmbireIceConnection } from './connectPrompt'
import { isAmbireIceUsbDevice } from './constants'
import { getAmbireIcePairing } from './pairingStorage'

/**
 * Whether the request goes to an Ambire Ice: one is attached and allowed. It must then be paired
 * and hold the key (the seed, and passphrase, the key was imported from), else the signing fails.
 * When an attached Ice isn't paired with this browser (or not anymore), the signing waits while
 * the Ice's connect tab asks the user to pair it (`canAskToConnect`), or to sign with the Trezor.
 */
const ambireIceHoldsKey = async (
  ambireIceCtrl: AmbireIceController,
  key: HdExternalKey,
  canAskToConnect = true
): Promise<boolean> => {
  const askToConnect = async (reason: string) => {
    if (!canAskToConnect) throw new ExternalSignerError(`${reason} Connect it, then sign again.`)

    console.warn('Ambire Ice: opening its connect page', { key: key.addr, reason })
    const answer = await requestAmbireIceConnection()
    if (answer === 'useTrezor') return false

    // Connected now, so it's checked again, without asking a second time
    return ambireIceHoldsKey(ambireIceCtrl, key, false)
  }

  const devices = (await navigator.usb?.getDevices()) ?? []
  const hasUsedAnIce = !!(await getAmbireIcePairing())
  // No Ice attached: the key signs with Trezor Connect. Once a browser was allowed to use an Ice
  // it remembers that, so an Ice it doesn't list here is almost always unplugged. (The Trezor
  // itself isn't listed either: Trezor Connect gets its USB access in its own popup.)
  if (!devices.some(isAmbireIceUsbDevice)) return false

  // Trezor Connect can't reach an Ice, so an unpaired one gets paired, not skipped
  if (!hasUsedAnIce) {
    return askToConnect('Your Ambire Ice needs to be paired with this browser once.')
  }

  const path = getHdPathFromTemplate(key.meta.hdPathTemplate, key.meta.index)
  const response = await ambireIceCtrl.walletSDK.ethereumGetAddress({ path, showOnTrezor: false })
  // Stored credentials the device no longer knows (e.g. it was wiped since)
  // The SDK's error codes are Trezor Connect's type, which doesn't list the Ice's own
  const errorCode = response.success ? undefined : (response.payload.code as string | undefined)
  if (errorCode === AMBIRE_ICE_PAIRING_REQUIRED) {
    return askToConnect('Your Ambire Ice needs to be paired with this browser again.')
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
      `Your Ambire Ice has a different wallet open (${shortenAddress(
        response.payload.address,
        13
      )}) than this key (${shortenAddress(
        key.addr,
        13
      )}). To sign with your Trezor, unplug the Ambire Ice.`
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
