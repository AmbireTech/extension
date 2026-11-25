/**
 * @jest-environment node
 */
import { beforeEach, describe, expect, jest, test } from '@jest/globals'

import { BIP44_STANDARD_DERIVATION_TEMPLATE } from '@ambire-common/consts/derivation'
import { HdExternalKey } from '@ambire-common/interfaces/keystore'
import { TrezorControllerInterface } from '@common/modules/hardware-wallet/interfaces/trezorController'

import type AmbireIceController from './AmbireIceController'
import createTrezorKeySigner from './createTrezorKeySigner'
import { getAmbireIcePairing } from './pairingStorage'

// The app's env module needs Expo, which isn't available here
jest.mock('@common/config/env', () => ({ isDev: false }))
jest.mock('./pairingStorage', () => ({ getAmbireIcePairing: jest.fn() }))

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
} as HdExternalKey

const ICE_USB = { vendorId: 0x1209, productId: 0x53c1, manufacturerName: 'Ambire' }
const TREZOR_USB = { vendorId: 0x1209, productId: 0x53c1, manufacturerName: 'SatoshiLabs' }

const makeController = (name: string, address: string | null) => {
  const signMessage = jest.fn(async () => ({
    success: true,
    payload: { address: KEY_ADDR, signature: SIGNATURE.slice(2) }
  }))
  const getAddress = jest.fn(async () =>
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

const signWith = async (iceAddress: string | null) => {
  const trezor = makeController('trezor', null)
  const ice = makeController('ambire', iceAddress)
  const TrezorKeySigner = createTrezorKeySigner(ice.controller as unknown as AmbireIceController)
  const signer = new TrezorKeySigner(key)
  signer.init(trezor.controller)

  return { signer, trezor, ice, sign: () => signer.signMessage('0x1234') }
}

describe('createTrezorKeySigner', () => {
  beforeEach(() => {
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

  test('signs through Trezor Connect when no Ambire Ice is attached', async () => {
    setUsbDevices([TREZOR_USB])
    const { trezor, ice, sign } = await signWith(KEY_ADDR)

    await expect(sign()).resolves.toBe(SIGNATURE)
    expect(ice.getAddress).not.toHaveBeenCalled()
    expect(trezor.signMessage).toHaveBeenCalledTimes(1)
  })

  test('signs through Trezor Connect when the attached Ambire Ice is not paired', async () => {
    setUsbDevices([ICE_USB])
    jest.mocked(getAmbireIcePairing).mockResolvedValue(null)
    const { trezor, ice, sign } = await signWith(KEY_ADDR)

    await expect(sign()).resolves.toBe(SIGNATURE)
    expect(ice.getAddress).not.toHaveBeenCalled()
    expect(trezor.signMessage).toHaveBeenCalledTimes(1)
  })

  test('fails, and signs nowhere, when the Ambire Ice has another wallet open', async () => {
    setUsbDevices([ICE_USB])
    const { trezor, ice, sign } = await signWith(OTHER_ADDR)

    await expect(sign()).rejects.toThrow(`at m/44'/60'/0'/0/1 it has ${OTHER_ADDR}`)
    expect(ice.signMessage).not.toHaveBeenCalled()
    expect(trezor.signMessage).not.toHaveBeenCalled()
  })

  test('fails, and signs nowhere, when the attached Ambire Ice does not answer', async () => {
    setUsbDevices([ICE_USB])
    const { trezor, ice, sign } = await signWith(null)

    await expect(sign()).rejects.toThrow("The Ambire Ice didn't answer (Device disconnected)")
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
    expect(trezor.signMessage).toHaveBeenCalledTimes(1)
  })
})
