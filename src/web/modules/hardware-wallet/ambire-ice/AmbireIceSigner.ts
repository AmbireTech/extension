import TrezorSigner from '@common/modules/hardware-wallet/libs/TrezorSigner'

/**
 * Signs for the `ambire` keys (the Ambire Ice). The Ambire Ice runs Trezor's firmware, so it signs the same
 * way as a Trezor, but over WebUSB (see `AmbireIceController`) instead of Trezor Connect.
 * Only in builds with `AMBIRE_ICE=true`, see the background.
 */
class AmbireIceSigner extends TrezorSigner {
  protected async waitBeforeDeviceRequest() {
    // No popups to keep apart: the device is reached directly, and its client already sends
    // one request at a time
  }
}

export default AmbireIceSigner
