/// <reference types="w3c-web-usb" />
import AmbireIceThpClient from './AmbireIceThpClient'
import { setAmbireIcePairing } from './pairingStorage'

/**
 * Pairs the extension with an Ambire Ice from a page (where the code it shows can be typed)
 * and stores the credentials the background then connects with.
 */
const pairAmbireIce = async (device: USBDevice, requestPairingCode: () => Promise<string>) => {
  const client = new AmbireIceThpClient({
    getDevice: async () => device,
    // Pairs anew even when credentials are stored, as they might be the ones that stopped
    // working (e.g. after the device was wiped)
    getPairing: async () => null,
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
