// Shared by the web (connect-webextension) and mobile (connect-mobile deep-link)
// Trezor SDK init. The same app identity is shown in the Trezor consent popup /
// Trezor Suite regardless of environment, so keep one source of truth.
export const TREZOR_CONNECT_MANIFEST = {
  email: 'wallet@ambire.com',
  appUrl: 'https://ambire.com',
  appName: 'Ambire',
  appIcon: 'https://www.ambire.com/ambire-trezor-connect-icon-light.png'
}

/**
 * What a request cancelled in Trezor Suite fails with on mobile. Suite reports it without a
 * code or message, so the deep-link service stamps this one on it
 */
export const TREZOR_SUITE_CANCELLED_MESSAGE = 'The request was cancelled in Trezor Suite.'

/**
 * Trezor Suite in the browser. Without the desktop app, Trezor Connect opens it to connect the
 * Trezor, so setting it up there first makes that first connection go smoothly
 */
export const TREZOR_SUITE_WEB_URL = 'https://suite.trezor.io/web/'
