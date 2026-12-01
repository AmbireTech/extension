import { describe, expect, jest, test } from '@jest/globals'

import ExternalSignerError from '@ambire-common/classes/ExternalSignerError'
import type LatticeController from '@common/modules/hardware-wallets/controllers/LatticeController'

import LatticeSigner from './LatticeSigner'

// The browser extension's app name (see `LATTICE_APP_NAME`)
jest.mock('@common/config/env', () => ({ isMobile: false }))
jest.mock('gridplus-sdk', () => ({
  Client: jest.fn(),
  // Only what building a signing request reads
  Constants: { SIGNING: { CURVES: {}, HASHES: {}, ENCODINGS: {} } },
  Utils: {}
}))

const key = {
  addr: `0x${'11'.repeat(20)}`,
  type: 'lattice',
  dedicatedToOneSA: false,
  meta: {
    deviceId: 'aa'.repeat(32),
    deviceModel: 'lattice1',
    hdPathTemplate: "m/44'/60'/0'/0/<account>",
    index: 0,
    createdAt: 0
  }
} as never

const txnRequest = {
  to: `0x${'22'.repeat(20)}`,
  value: 1n,
  data: '0x',
  chainId: 1n,
  nonce: 0,
  gasLimit: 21000n,
  maxFeePerGas: 2n,
  maxPriorityFeePerGas: 1n
} as never

/** A connected Lattice1 whose answer to the signing request is `answer` */
const makeSigner = (answer: () => Promise<unknown>) => {
  const signer = new LatticeSigner(key)
  signer.init({
    unlock: async () => 'ALREADY_UNLOCKED',
    walletSDK: { getFwVersion: () => ({ major: 0, minor: 18, fix: 9 }) },
    signOnDevice: answer
  } as unknown as LatticeController)
  return signer
}

describe('LatticeSigner errors when signing a transaction', () => {
  test('keeps an error Ambire already explained, with whether to report it', async () => {
    const signer = makeSigner(async () => {
      throw new ExternalSignerError(
        'Your Lattice1 is no longer connected to Ambire. Please try signing again.',
        { sendCrashReport: true }
      )
    })

    await expect(signer.signRawTransaction(txnRequest)).rejects.toMatchObject({
      message: 'Your Lattice1 is no longer connected to Ambire. Please try signing again.',
      sendCrashReport: true
    })
  })

  test('keeps a cancel by the user as it is, so it is not reported', async () => {
    const signer = makeSigner(async () => {
      throw new ExternalSignerError('Signing with your Lattice1 was cancelled.')
    })

    await expect(signer.signRawTransaction(txnRequest)).rejects.toMatchObject({
      message: 'Signing with your Lattice1 was cancelled.',
      sendCrashReport: false
    })
  })

  test('says in plain words that the Lattice1 returned no signature, and reports it', async () => {
    const signer = makeSigner(async () => ({}))

    await expect(signer.signRawTransaction(txnRequest)).rejects.toMatchObject({
      message: 'Your Lattice1 did not return a signature. Please try again.',
      sendCrashReport: true
    })
  })

  test('says in plain words that signing failed when the error has no message', async () => {
    const signer = makeSigner(async () => {
      throw {}
    })

    await expect(signer.signRawTransaction(txnRequest)).rejects.toMatchObject({
      message: 'Signing with your Lattice1 failed. Please try again.',
      sendCrashReport: true
    })
  })
})
