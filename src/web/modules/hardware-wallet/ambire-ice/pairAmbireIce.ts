/// <reference types="w3c-web-usb" />
import { setAmbireIcePairing } from './pairingStorage'

/**
 * Pairs the extension with an Ambire Ice from a page (where the code it shows can be typed)
 * and stores the credentials the background then connects with. Builds with `AMBIRE_ICE=true`
 * only: the `process.env.AMBIRE_ICE` check is inlined at build time, so other builds leave the
 * THP client (and the Trezor packages it pulls in) out of the UI bundle.
 */
const pairAmbireIce = async (device: USBDevice, requestPairingCode: () => Promise<string>) => {
  if (process.env.AMBIRE_ICE === 'true') {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { default: AmbireIceThpClient } = require('./AmbireIceThpClient')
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
    return
  }

  throw new Error('This build of Ambire does not support the Ambire Ice.')
}

export default pairAmbireIce
