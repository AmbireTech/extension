import { describe, expect, jest, test } from '@jest/globals'

import ExternalSignerError from '@ambire-common/classes/ExternalSignerError'
import LatticeController, {
  LatticeSignature
} from '@common/modules/hardware-wallets/controllers/LatticeController'
import {
  LATTICE_ERROR_MESSAGES,
  RELAY_HINT
} from '@common/modules/hardware-wallets/controllers/LatticeController/latticePairing'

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

/**
 * A connected Lattice1 whose answer to the signing request is `answer`. `unlock` stands in for
 * connecting it, e.g. to hold it. `customRelayUrl` is the user's own relay it's reached through.
 */
const makeSigner = (
  answer: () => Promise<unknown>,
  unlock: () => Promise<unknown> = async () => 'ALREADY_UNLOCKED',
  customRelayUrl: string | null = null
) => {
  const controller = {
    customRelayUrl,
    unlockForSignature: jest.fn<(signature: LatticeSignature) => Promise<unknown>>(unlock),
    endSignature: jest.fn<(signature: LatticeSignature) => void>(),
    cancelSignature: jest.fn<(signature: LatticeSignature) => void>(),
    signingCleanup: jest.fn(async () => {}),
    walletSDK: { getFwVersion: () => ({ major: 0, minor: 18, fix: 9 }) },
    signOnDevice:
      jest.fn<(signature: LatticeSignature, request: unknown) => Promise<unknown>>(answer),
    // The key is in the Lattice1's active wallet
    _keyIdxInCurrentWallet: jest.fn(async () => 0)
  }
  const signer = new LatticeSigner(key)
  signer.init(controller as unknown as LatticeController)
  return { signer, controller }
}

describe('LatticeSigner errors when signing a transaction', () => {
  test('keeps an error Ambire already explained, with whether to report it', async () => {
    const { signer } = makeSigner(async () => {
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
    const { signer } = makeSigner(async () => {
      throw new ExternalSignerError('Signing with your Lattice1 was cancelled.')
    })

    await expect(signer.signRawTransaction(txnRequest)).rejects.toMatchObject({
      message: 'Signing with your Lattice1 was cancelled.',
      sendCrashReport: false
    })
  })

  test('says in plain words that the Lattice1 returned no signature, and reports it', async () => {
    const { signer } = makeSigner(async () => ({}))

    await expect(signer.signRawTransaction(txnRequest)).rejects.toMatchObject({
      message: 'Your Lattice1 did not return a signature. Please try again.',
      sendCrashReport: true
    })
  })

  test('says in plain words that signing failed when the error has no message', async () => {
    const { signer } = makeSigner(async () => {
      throw {}
    })

    await expect(signer.signRawTransaction(txnRequest)).rejects.toMatchObject({
      message: 'Signing with your Lattice1 failed. Please try again.',
      sendCrashReport: true
    })
  })
})

describe('LatticeSigner errors when the Lattice1 does not answer', () => {
  const RELAY_URL = 'http://192.168.1.10:3000'
  const noAnswer = async () => {
    throw new Error('Failed to make request to device:\nFailed to fetch')
  }
  const signWith = {
    transaction: (signer: LatticeSigner) => signer.signRawTransaction(txnRequest),
    message: (signer: LatticeSigner) => signer.signMessage('0x01')
  }

  test.each([['transaction' as const], ['message' as const]])(
    'says so in plain words when signing a %s through the GridPlus relay',
    async (kind) => {
      const { signer } = makeSigner(noAnswer)

      // The exact message, as `toThrow` with a string only checks that the message contains it
      await expect(signWith[kind](signer)).rejects.toMatchObject({
        message: LATTICE_ERROR_MESSAGES.noAnswer
      })
    }
  )

  test.each([['transaction' as const], ['message' as const]])(
    'asks to check the own relay too when signing a %s through it',
    async (kind) => {
      const { signer } = makeSigner(noAnswer, undefined, RELAY_URL)

      await expect(signWith[kind](signer)).rejects.toMatchObject({
        message: `${LATTICE_ERROR_MESSAGES.noAnswer} ${RELAY_HINT}`
      })
    }
  )
})

describe('LatticeSigner cancelling its signature', () => {
  const SIGNING_CANCELLED_MESSAGE = 'Signing with your Lattice1 was cancelled.'
  const approved = async () => ({ sig: { r: '0x01', s: '0x02', v: 27 } })

  /** A connect the test ends, with a promise that resolves once it started */
  const holdConnect = () => {
    let started: () => void = () => {}
    let finish: () => void = () => {}
    const isStarted = new Promise<void>((resolve) => {
      started = resolve
    })
    const connect = () =>
      new Promise<unknown>((resolve) => {
        finish = () => resolve('ALREADY_UNLOCKED')
        started()
      })
    return { connect, isStarted, finish: () => finish() }
  }

  test('BUG: a cancel before signing starts never connects the Lattice1', async () => {
    const { signer, controller } = makeSigner(approved)

    // E.g. the user cancelled while the account state loaded, before the signer was used
    await signer.signingCleanup()

    await expect(signer.signRawTransaction(txnRequest)).rejects.toMatchObject({
      message: SIGNING_CANCELLED_MESSAGE,
      sendCrashReport: false
    })
    await expect(signer.signMessage('0x01')).rejects.toThrow(SIGNING_CANCELLED_MESSAGE)
    expect(controller.unlockForSignature).not.toHaveBeenCalled()
    expect(controller.signOnDevice).not.toHaveBeenCalled()
  })

  test('BUG: a cancel stops only the signature of this signer, not every one on the Lattice1', async () => {
    const { connect, isStarted } = holdConnect()
    const { signer, controller } = makeSigner(approved, connect)
    const signing = signer.signMessage('0x01')
    await isStarted
    const signature = controller.unlockForSignature.mock.calls[0]![0]

    await signer.signingCleanup()

    expect(signature).toBeInstanceOf(LatticeSignature)
    expect(controller.cancelSignature).toHaveBeenCalledWith(signature)
    expect(controller.signingCleanup).not.toHaveBeenCalled()
    // The controller stops it, so the held connect is left as it is
    void signing
  })

  test('sends the request for the signature it connected', async () => {
    const { signer, controller } = makeSigner(approved)

    await signer.signMessage('0x01')

    const signature = controller.unlockForSignature.mock.calls[0]![0]
    expect(controller.signOnDevice).toHaveBeenCalledWith(signature, expect.anything())
  })

  test('ends its signature once it signed', async () => {
    const { signer, controller } = makeSigner(approved)

    await signer.signMessage('0x01')

    const signature = controller.unlockForSignature.mock.calls[0]![0]
    expect(controller.endSignature).toHaveBeenCalledWith(signature)
  })

  test('ends its signature when signing fails', async () => {
    const { signer, controller } = makeSigner(async () => {
      throw new ExternalSignerError('Rejected by your Lattice1.')
    })

    await expect(signer.signRawTransaction(txnRequest)).rejects.toThrow(
      'Rejected by your Lattice1.'
    )

    const signature = controller.unlockForSignature.mock.calls[0]![0]
    expect(controller.endSignature).toHaveBeenCalledWith(signature)
  })

  test('ends its signature when connecting fails', async () => {
    const { signer, controller } = makeSigner(approved, async () => {
      throw new ExternalSignerError('Your Lattice1 did not answer.')
    })

    await expect(signer.signMessage('0x01')).rejects.toThrow('Your Lattice1 did not answer.')

    const signature = controller.unlockForSignature.mock.calls[0]![0]
    expect(controller.endSignature).toHaveBeenCalledWith(signature)
    expect(controller.signOnDevice).not.toHaveBeenCalled()
  })

  test('a cancel after its signing ended stops no other signature', async () => {
    const { signer, controller } = makeSigner(approved)
    await signer.signMessage('0x01')

    await signer.signingCleanup()

    expect(controller.cancelSignature).not.toHaveBeenCalled()
    expect(controller.signingCleanup).not.toHaveBeenCalled()
  })

  test('uses a new signature for each request', async () => {
    const { signer, controller } = makeSigner(approved)

    await signer.signMessage('0x01')
    await signer.signMessage('0x02')

    const [first, second] = controller.unlockForSignature.mock.calls.map(([signature]) => signature)
    expect(first).toBeInstanceOf(LatticeSignature)
    expect(second).toBeInstanceOf(LatticeSignature)
    expect(first).not.toBe(second)
  })
})
