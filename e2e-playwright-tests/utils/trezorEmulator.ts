import TrezorConnect, { UI } from '@trezor/connect'
import { TrezorUserEnvLink } from '@trezor/trezor-user-env-link/libDev/src/websocket-client.js'

/** Options for `setup`. `mnemonic` is a key of `MNEMONICS` or a whole phrase. */
type EmulatorOptions = {
  version?: string
  model?: string
  mnemonic?: string
  pin?: string
  passphrase_protection?: boolean
  label?: string
  settings?: Record<string, unknown>
}

const MNEMONICS = {
  mnemonic_all: 'all all all all all all all all all all all all',
  mnemonic_12: 'alcohol woman abuse must during monitor noble actual mixed trade anger aisle',
  mnemonic_abandon:
    'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
}

const TREZOR_CONNECT_MANIFEST = {
  appName: 'Ambire Wallet',
  email: 'wallet@ambire.com',
  appUrl: 'https://wallet.ambire.com'
}

export const getController = () => {
  TrezorUserEnvLink.on('disconnected', () => {
    console.error('TrezorUserEnvLink WS disconnected')
  })

  return TrezorUserEnvLink
}

export const setup = async (
  trezorUserEnvLink: typeof TrezorUserEnvLink,
  options?: EmulatorOptions
) => {
  await trezorUserEnvLink.connect()

  if (!options) {
    return true
  }

  await trezorUserEnvLink.api.stopEmu()
  await trezorUserEnvLink.api.stopBridge()

  if (!options.mnemonic) return true

  await trezorUserEnvLink.api.startEmu({ ...options, wipe: true })

  const mnemonic =
    typeof options.mnemonic === 'string' && options.mnemonic.indexOf(' ') > 0
      ? options.mnemonic
      : MNEMONICS[options.mnemonic as keyof typeof MNEMONICS] || MNEMONICS.mnemonic_all

  await trezorUserEnvLink.api.setupEmu({
    ...options,
    mnemonic,
    pin: options.pin || '',
    passphrase_protection: !!options.passphrase_protection,
    label: options.label || 'TrezorT',
    needs_backup: false
  })

  if (options.settings) {
    try {
      await trezorUserEnvLink.send({ type: 'emulator-apply-settings', ...options.settings })
    } catch (e) {
      console.warn('Setup apply settings failed', options.settings, e.message)
    }
  }

  await trezorUserEnvLink.api.startBridge()
}

export const initTrezorConnect = async (
  trezorUserEnvLink: typeof TrezorUserEnvLink,
  options?: Partial<Parameters<typeof TrezorConnect.init>[0]>
) => {
  // Ensure stale singleton state from a previous test run is cleared.
  TrezorConnect.dispose()
  TrezorConnect.removeAllListeners()

  TrezorConnect.on('device-connect', (device) => {
    if (!device.features) {
      throw new Error('Device features not available')
    }
  })

  TrezorConnect.on(UI.REQUEST_CONFIRMATION, () => {
    TrezorConnect.uiResponse({
      type: UI.RECEIVE_CONFIRMATION,
      payload: true
    })
  })

  TrezorConnect.on(UI.REQUEST_BUTTON, () => {
    setTimeout(() => trezorUserEnvLink.send({ type: 'emulator-press-yes' }), 1)
  })

  await TrezorConnect.init({
    manifest: TREZOR_CONNECT_MANIFEST,
    transports: ['BridgeTransport'],
    debug: false,
    popup: false,
    pendingTransportEvent: true,
    // connectSrc: process.env.TREZOR_CONNECT_SRC,
    ...options
  })
}

export const disposeTrezorConnect = () => {
  TrezorConnect.removeAllListeners()
  TrezorConnect.dispose()
}
