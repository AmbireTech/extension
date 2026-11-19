/// <reference types="w3c-web-usb" />

/**
 * The Ambire Ice runs Trezor's firmware (built as Trezor's T3T2 model), so it uses Trezor's
 * USB ids (`io/usb/usb_config.c` in the firmware). Only the manufacturer name, set by the
 * `ambire_p0` board, tells it apart from a Trezor.
 */
export const AMBIRE_ICE_WEBUSB_FILTERS: USBDeviceFilter[] = [
  { vendorId: 0x1209, productId: 0x53c1 }
]

const AMBIRE_ICE_USB_MANUFACTURER = 'ambire'

/**
 * Whether this build supports the Ambire Ice: set `AMBIRE_ICE=true` in `.env` (or the build
 * command) of any build, production included. It's inlined at build time, so builds without it
 * leave the Ambire Ice code (and the Trezor packages it pulls in) out entirely. The gates that
 * keep the code out (`loadAmbireIceSupport` in the background, `pairAmbireIce`) check
 * `process.env.AMBIRE_ICE` directly, as webpack drops a dead branch only when its condition is
 * written out in place.
 */
export const isAmbireIceEnabled = process.env.AMBIRE_ICE === 'true'

/** Whether a WebUSB device is an Ambire Ice running its firmware (not its bootloader). */
export const isAmbireIceUsbDevice = (device: USBDevice) =>
  AMBIRE_ICE_WEBUSB_FILTERS.some(
    (filter) => filter.vendorId === device.vendorId && filter.productId === device.productId
  ) && device.manufacturerName?.trim().toLowerCase() === AMBIRE_ICE_USB_MANUFACTURER

export const isAmbireIceWebUsbSupported = () => typeof navigator !== 'undefined' && !!navigator.usb

/**
 * Asks the browser for an Ambire Ice, or takes the one it already allowed. Must be called
 * directly from a user gesture, as the browser shows its device picker only then.
 */
export const requestAmbireIceDevice = async () => {
  const authorizedDevices = await navigator.usb.getDevices()
  const device =
    authorizedDevices.find(isAmbireIceUsbDevice) ||
    (await navigator.usb.requestDevice({ filters: AMBIRE_ICE_WEBUSB_FILTERS }))
  if (!isAmbireIceUsbDevice(device)) {
    throw new Error('The selected device is not an Ambire Ice. Pick the one named Ambire.')
  }

  return device
}

/** `browser.storage.local` key of the THP pairing credentials, see `AmbireIcePairing`. */
export const AMBIRE_ICE_PAIRING_STORAGE_KEY = 'ambireIceThpPairing'

/** The host and app names the Ambire Ice shows when asked to pair. */
export const AMBIRE_ICE_HOST_NAME = 'Ambire Wallet'
export const AMBIRE_ICE_APP_NAME = 'Ambire Wallet extension'
