/// <reference types="w3c-web-usb" />
import type { TrezorWalletSDK } from '@common/modules/hardware-wallet/interfaces/trezorController'

import AmbireIceThpClient from './AmbireIceThpClient'
import AmbireIceWalletSDK from './AmbireIceWalletSDK'
import { isAmbireIceUsbDevice } from './constants'
import { getAmbireIcePairing } from './pairingStorage'

/**
 * Whether an Ambire Ice the user allowed Ambire to use (from the Ambire Ice connect screen)
 * is plugged in. Trezors are allowed only for Trezor Connect's own site, so they never match.
 */
const hasConnectedAmbireIce = async () => {
  if (typeof navigator === 'undefined' || !navigator.usb) return false

  try {
    const devices = await navigator.usb.getDevices()
    return devices.some(isAmbireIceUsbDevice)
  } catch (error) {
    console.error('Ambire Ice: failed to list the allowed USB devices', error)
    return false
  }
}

/**
 * Wraps the Trezor Connect SDK so that its calls go to a plugged in Ambire Ice over WebUSB
 * instead (it runs Trezor's firmware, so it signs for the same `trezor` keys), and to Trezor
 * Connect otherwise. Only in builds with `AMBIRE_ICE=true`, see `TrezorController`.
 */
const createAmbireIceAwareTrezorSDK = (trezorConnectSDK: TrezorWalletSDK): TrezorWalletSDK => {
  const client = new AmbireIceThpClient({ getPairing: getAmbireIcePairing })
  const ambireIceSDK = new AmbireIceWalletSDK(client) as unknown as TrezorWalletSDK

  // Unplugging powers the device off, which drops its channel. Registered once for the
  // lifetime of the background, like the SDK it wraps.
  navigator.usb?.addEventListener('disconnect', (event: USBConnectionEvent) => {
    if (isAmbireIceUsbDevice(event.device)) void client.reset()
  })

  const pickSDK = async () => ((await hasConnectedAmbireIce()) ? ambireIceSDK : trezorConnectSDK)

  return {
    ethereumGetAddress: async (params: any) => (await pickSDK()).ethereumGetAddress(params),
    ethereumGetPublicKey: async (params: any) => (await pickSDK()).ethereumGetPublicKey(params),
    ethereumSignTransaction: async (params: any) =>
      (await pickSDK()).ethereumSignTransaction(params),
    ethereumSignTypedData: async (params: any) => (await pickSDK()).ethereumSignTypedData(params),
    ethereumSignMessage: async (params: any) => (await pickSDK()).ethereumSignMessage(params)
  } as TrezorWalletSDK
}

export default createAmbireIceAwareTrezorSDK
