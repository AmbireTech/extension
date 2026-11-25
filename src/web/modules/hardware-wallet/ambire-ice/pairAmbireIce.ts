/// <reference types="w3c-web-usb" />
import AmbireIceThpClient from './AmbireIceThpClient'
import { getAmbireIcePairing, setAmbireIcePairing } from './pairingStorage'

/**
 * Pairs the extension with an Ambire Ice from a page (where the code it shows can be typed)
 * and stores the credentials the background then connects with. With `reusePairing`, stored
 * credentials the device still knows connect without the code; otherwise it pairs anew.
 */
const pairAmbireIce = async (
  device: USBDevice,
  requestPairingCode: () => Promise<string>,
  { reusePairing = false }: { reusePairing?: boolean } = {}
) => {
  const client = new AmbireIceThpClient({
    getDevice: async () => device,
    // Without `reusePairing`, pairs anew even when credentials are stored, as they might be
    // the ones that stopped working (e.g. after the device was wiped)
    getPairing: reusePairing ? getAmbireIcePairing : async () => null,
    onPaired: setAmbireIcePairing,
    requestPairingCode
  })
  try {
    await client.pair()
  } finally {
    // Releases the device for the background, which connects with the stored credentials
    await client.reset()
  }
}

export default pairAmbireIce
