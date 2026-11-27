/**
 * @jest-environment node
 */
import { beforeEach, describe, expect, jest, test } from '@jest/globals'

import { BIP44_STANDARD_DERIVATION_TEMPLATE } from '@ambire-common/consts/derivation'
import { HdExternalKey } from '@ambire-common/interfaces/keystore'
import shortenAddress from '@ambire-common/utils/shortenAddress'
import { TrezorControllerInterface } from '@common/modules/hardware-wallet/interfaces/trezorController'

import type AmbireIceController from './AmbireIceController'
import createTrezorKeySigner from './createTrezorKeySigner'
import { requestAmbireIceConnection } from './connectPrompt'
import { getAmbireIcePairing } from './pairingStorage'

// The app's env module needs Expo, which isn't available here
jest.mock('@common/config/env', () => ({ isDev: false }))
jest.mock('./pairingStorage', () => ({ getAmbireIcePairing: jest.fn() }))
// What the user does in the Ice's connect tab, see `connectPrompt`
jest.mock('./connectPrompt', () => ({ requestAmbireIceConnection: jest.fn() }))

const KEY_ADDR = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8'
const OTHER_ADDR = '0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC'
const SIGNATURE = `0x${'11'.repeat(65)}`

const key: HdExternalKey = {
  addr: KEY_ADDR,
  type: 'trezor',
  label: 'Trezor key',
  dedicatedToOneSA: true,
  isExternallyStored: true,
  meta: {
    deviceId: 'the-trezor',
    deviceModel: 'Safe 5',
    hdPathTemplate: BIP44_STANDARD_DERIVATION_TEMPLATE,
    index: 1
  }
} as unknown as HdExternalKey

const ICE_USB = { vendorId: 0x1209, productId: 0x53c1, manufacturerName: 'Ambire' }
const TREZOR_USB = { vendorId: 0x1209, productId: 0x53c1, manufacturerName: 'SatoshiLabs' }

const makeController = (name: string, address: string | null) => {
  const signMessage = jest.fn(async () => ({
    success: true,
    payload: { address: KEY_ADDR, signature: SIGNATURE.slice(2) }
  }))
  const getAddress = jest.fn<(params: unknown) => Promise<unknown>>(async () =>
    address
      ? { success: true, payload: { address } }
      : { success: false, payload: { error: 'Device disconnected' } }
  )
  const controller = {
    type: name,
    isInitiated: true,
    initialLoadPromise: Promise.resolve(),
    signingCleanup: jest.fn(async () => {}),
    walletSDK: { ethereumSignMessage: signMessage, ethereumGetAddress: getAddress }
  } as unknown as TrezorControllerInterface

  return { controller, signMessage, getAddress }
}

const setUsbDevices = (devices: object[]) => {
  Object.defineProperty(globalThis, 'navigator', {
    value: { usb: { getDevices: async () => devices } },
    configurable: true
  })
}

const signWith = async (iceAddress: string | null, iceErrorCode?: string) => {
  const trezor = makeController('trezor', null)
  const ice = makeController('ambire', iceAddress)
  if (iceErrorCode) {
    ice.getAddress.mockImplementation(async () => ({
      success: false,
      payload: {
        error: 'Your Ambire Ice needs to be paired with Ambire first.',
        code: iceErrorCode
      }
    }))
  }
  const TrezorKeySigner = createTrezorKeySigner(ice.controller as unknown as AmbireIceController)
  const signer = new TrezorKeySigner(key)
  signer.init(trezor.controller)

  return { signer, trezor, ice, sign: () => signer.signMessage('0x1234') }
}

describe('createTrezorKeySigner', () => {
  beforeEach(() => {
    jest.mocked(requestAmbireIceConnection).mockReset()
    jest.mocked(getAmbireIcePairing).mockResolvedValue({ staticKey: 'aa', credentials: [] })
  })

  test('signs on an attached, paired Ambire Ice that holds the key', async () => {
    setUsbDevices([ICE_USB])
    const { trezor, ice, sign } = await signWith(KEY_ADDR.toLowerCase())

    await expect(sign()).resolves.toBe(SIGNATURE)
    expect(ice.getAddress).toHaveBeenCalledWith({ path: "m/44'/60'/0'/0/1", showOnTrezor: false })
    expect(ice.signMessage).toHaveBeenCalledTimes(1)
    expect(trezor.signMessage).not.toHaveBeenCalled()
  })

  // Must not fire: a Trezor user who never used an Ice keeps Trezor Connect, no tab
  test('signs through Trezor Connect when this browser has never used an Ambire Ice', async () => {
    setUsbDevices([TREZOR_USB])
    jest.mocked(getAmbireIcePairing).mockResolvedValue(null)
    const { trezor, ice, sign } = await signWith(KEY_ADDR)

    await expect(sign()).resolves.toBe(SIGNATURE)
    expect(ice.getAddress).not.toHaveBeenCalled()
    expect(trezor.signMessage).toHaveBeenCalledTimes(1)
    expect(requestAmbireIceConnection).not.toHaveBeenCalled()
  })

  // The Ice is unplugged: no tab in the way of the Trezor
  test('signs through Trezor Connect when no Ice is attached, also after using one', async () => {
    setUsbDevices([])
    const { trezor, ice, sign } = await signWith(KEY_ADDR)

    await expect(sign()).resolves.toBe(SIGNATURE)
    expect(requestAmbireIceConnection).not.toHaveBeenCalled()
    expect(ice.getAddress).not.toHaveBeenCalled()
    expect(trezor.signMessage).toHaveBeenCalledTimes(1)
  })

  test('signs through Trezor Connect when the user picks the Trezor in the connect tab', async () => {
    setUsbDevices([ICE_USB])
    jest.mocked(getAmbireIcePairing).mockResolvedValueOnce(null)
    jest.mocked(requestAmbireIceConnection).mockResolvedValue('useTrezor')
    const { trezor, ice, sign } = await signWith(KEY_ADDR)

    await expect(sign()).resolves.toBe(SIGNATURE)
    expect(ice.getAddress).not.toHaveBeenCalled()
    expect(trezor.signMessage).toHaveBeenCalledTimes(1)
  })

  test('fails, and signs nowhere, when the user cancels the connect tab', async () => {
    setUsbDevices([ICE_USB])
    jest.mocked(getAmbireIcePairing).mockResolvedValueOnce(null)
    jest
      .mocked(requestAmbireIceConnection)
      .mockRejectedValue(new Error('Connecting the Ambire Ice was cancelled.'))
    const { trezor, ice, sign } = await signWith(KEY_ADDR)

    await expect(sign()).rejects.toThrow('Connecting the Ambire Ice was cancelled.')
    expect(ice.signMessage).not.toHaveBeenCalled()
    expect(trezor.signMessage).not.toHaveBeenCalled()
  })

  test('asks to pair an allowed Ice that was never paired', async () => {
    setUsbDevices([ICE_USB])
    jest.mocked(getAmbireIcePairing).mockResolvedValueOnce(null)
    jest.mocked(requestAmbireIceConnection).mockResolvedValue('connected')
    const { trezor, ice, sign } = await signWith(KEY_ADDR)

    await expect(sign()).resolves.toBe(SIGNATURE)
    expect(requestAmbireIceConnection).toHaveBeenCalledTimes(1)
    expect(ice.signMessage).toHaveBeenCalledTimes(1)
    expect(trezor.signMessage).not.toHaveBeenCalled()
  })

  // The tab answered, but the device still doesn't know this browser: no second tab
  test('asks only once, and fails when the Ice still needs pairing after it', async () => {
    setUsbDevices([ICE_USB])
    jest.mocked(requestAmbireIceConnection).mockResolvedValue('connected')
    const { trezor, ice, sign } = await signWith(null, 'AmbireIce_PairingRequired')

    await expect(sign()).rejects.toThrow('needs to be paired with this browser again')
    expect(requestAmbireIceConnection).toHaveBeenCalledTimes(1)
    expect(ice.signMessage).not.toHaveBeenCalled()
    expect(trezor.signMessage).not.toHaveBeenCalled()
  })

  test('fails, and signs nowhere, when the Ambire Ice has another wallet open', async () => {
    setUsbDevices([ICE_USB])
    const { trezor, ice, sign } = await signWith(OTHER_ADDR)

    // Both addresses, shortened like in the other hardware wallet errors
    await expect(sign()).rejects.toThrow(
      `a different wallet open (${shortenAddress(OTHER_ADDR, 13)}) than this key (${shortenAddress(
        KEY_ADDR,
        13
      )})`
    )
    expect(ice.signMessage).not.toHaveBeenCalled()
    expect(trezor.signMessage).not.toHaveBeenCalled()
  })

  test('fails, and signs nowhere, when the attached Ambire Ice does not answer', async () => {
    setUsbDevices([ICE_USB])
    const { trezor, ice, sign } = await signWith(null)

    await expect(sign()).rejects.toThrow("The Ambire Ice didn't answer (Device disconnected)")
    expect(requestAmbireIceConnection).not.toHaveBeenCalled()
    expect(ice.signMessage).not.toHaveBeenCalled()
    expect(trezor.signMessage).not.toHaveBeenCalled()
  })

  test('decides again on every signing (the Ice unplugged in between)', async () => {
    setUsbDevices([ICE_USB])
    const { trezor, ice, sign } = await signWith(KEY_ADDR)
    await sign()
    setUsbDevices([])
    await sign()

    expect(ice.signMessage).toHaveBeenCalledTimes(1)
    expect(requestAmbireIceConnection).not.toHaveBeenCalled()
    expect(trezor.signMessage).toHaveBeenCalledTimes(1)
  })
})
