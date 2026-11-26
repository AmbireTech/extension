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
const openedTabs: string[] = []
jest.mock('@web/constants/browserapi', () => ({
  browser: {
    runtime: { getURL: (path: string) => `chrome-extension://ambire/${path}` },
    tabs: {
      create: async ({ url }: { url: string }) => {
        openedTabs.push(url)
      }
    }
  }
}))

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
    openedTabs.length = 0
    jest.mocked(getAmbireIcePairing).mockResolvedValue({ staticKey: 'aa', credentials: [] })
  })

  const CONNECT_TAB =
    'chrome-extension://ambire/tab.html#/ambire-ice-connect?isReauthorization=true'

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
    expect(openedTabs).toEqual([])
  })

  test('opens the connect tab when the browser may not use the Ice (or it is unplugged)', async () => {
    setUsbDevices([TREZOR_USB])
    const { trezor, ice, sign } = await signWith(KEY_ADDR)

    await expect(sign()).rejects.toThrow("Ambire can't reach your Ambire Ice.")
    expect(openedTabs).toEqual([CONNECT_TAB])
    expect(ice.signMessage).not.toHaveBeenCalled()
    expect(trezor.signMessage).not.toHaveBeenCalled()
  })

  test('opens the connect tab when an allowed Ice was never paired', async () => {
    setUsbDevices([ICE_USB])
    jest.mocked(getAmbireIcePairing).mockResolvedValue(null)
    const { trezor, ice, sign } = await signWith(KEY_ADDR)

    await expect(sign()).rejects.toThrow('needs to be paired with this browser once')
    expect(openedTabs).toEqual([CONNECT_TAB])
    expect(ice.getAddress).not.toHaveBeenCalled()
    expect(trezor.signMessage).not.toHaveBeenCalled()
  })

  test('opens the connect tab when the Ice forgot the pairing (wiped since)', async () => {
    setUsbDevices([ICE_USB])
    const { trezor, ice, sign } = await signWith(null, 'AmbireIce_PairingRequired')

    await expect(sign()).rejects.toThrow('needs to be paired with this browser again')
    expect(openedTabs).toEqual([CONNECT_TAB])
    expect(ice.signMessage).not.toHaveBeenCalled()
    expect(trezor.signMessage).not.toHaveBeenCalled()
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
    expect(openedTabs).toEqual([])
    expect(ice.signMessage).not.toHaveBeenCalled()
    expect(trezor.signMessage).not.toHaveBeenCalled()
  })

  test('decides again on every signing (the Ice unplugged in between)', async () => {
    setUsbDevices([ICE_USB])
    const { trezor, ice, sign } = await signWith(KEY_ADDR)
    await sign()
    setUsbDevices([])
    await expect(sign()).rejects.toThrow("Ambire can't reach your Ambire Ice.")

    expect(ice.signMessage).toHaveBeenCalledTimes(1)
    expect(trezor.signMessage).not.toHaveBeenCalled()
  })
})
