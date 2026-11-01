/**
 * @jest-environment node
 */
import {
  getAddress,
  getBytes,
  hashMessage,
  HDNodeWallet,
  hexlify,
  Signature,
  toUtf8String,
  Transaction,
  TypedDataEncoder,
  verifyMessage,
  verifyTypedData
} from 'ethers'

import { beforeEach, describe, expect, jest, test } from '@jest/globals'

import { BIP44_STANDARD_DERIVATION_TEMPLATE } from '@ambire-common/consts/derivation'
import { ExternalKey } from '@ambire-common/interfaces/keystore'
import { getHdPathFromTemplate } from '@ambire-common/utils/hdPath'
import { TrezorControllerInterface } from '@common/modules/hardware-wallet/interfaces/trezorController'
import TrezorSigner from '@common/modules/hardware-wallet/libs/TrezorSigner'

import AmbireIceThpClient, { AmbireIceDeviceError } from './AmbireIceThpClient'
import AmbireIceWalletSDK from './AmbireIceWalletSDK'

// The app's env module needs Expo, which isn't available here
jest.mock('@common/config/env', () => ({ isDev: false }))
// TrezorSigner waits between Trezor Connect popups, there are none here
jest.mock('@ambire-common/utils/wait', () => ({ __esModule: true, default: async () => {} }))

const MNEMONIC = 'test test test test test test test test test test test junk'
const HARDENED = 0x80000000
const KEY_PATH = getHdPathFromTemplate(BIP44_STANDARD_DERIVATION_TEMPLATE, 0)
const wallet = HDNodeWallet.fromPhrase(MNEMONIC, undefined, KEY_PATH)
const KEY_ADDRESS_N = [44 + HARDENED, 60 + HARDENED, HARDENED, 0, 0]
// `MAX_CHAIN_ID` in the firmware's sign_tx.py: above it, `v` wouldn't fit into an uint32
const MAX_CHAIN_ID_WITH_FULL_V = (0xffffffff - 36) / 2

// `EthereumDataType` in @trezor/protobuf's messages.json
const DATA_TYPE = { UINT: 1, INT: 2, BYTES: 3, STRING: 4, BOOL: 5, ADDRESS: 6, ARRAY: 7, STRUCT: 8 }

type HostMessage = { name: string; data: any }
type DeviceMessage = { type: string; message: any }
type FieldType = { data_type: number; size?: number; entry_type?: FieldType; struct_name?: string }

/** Turns a field type the host sent back into the Solidity type it describes. */
const toSolidityType = (type: FieldType): string => {
  if (type.data_type === DATA_TYPE.UINT) return `uint${type.size! * 8}`
  if (type.data_type === DATA_TYPE.INT) return `int${type.size! * 8}`
  if (type.data_type === DATA_TYPE.BYTES) return type.size ? `bytes${type.size}` : 'bytes'
  if (type.data_type === DATA_TYPE.STRING) return 'string'
  if (type.data_type === DATA_TYPE.BOOL) return 'bool'
  if (type.data_type === DATA_TYPE.ADDRESS) return 'address'
  if (type.data_type === DATA_TYPE.ARRAY) {
    return `${toSolidityType(type.entry_type!)}[${type.size ?? ''}]`
  }

  return type.struct_name!
}

/** Reads a value the host sent the way the firmware does, independently of how it was encoded. */
const decodeValue = (type: FieldType, hex: string) => {
  const bytes = getBytes(`0x${hex}`)
  if (type.data_type === DATA_TYPE.UINT) return BigInt(`0x${hex || '0'}`)
  if (type.data_type === DATA_TYPE.INT) {
    return BigInt.asIntN(bytes.length * 8, BigInt(`0x${hex || '0'}`))
  }
  if (type.data_type === DATA_TYPE.BYTES) return hexlify(bytes)
  if (type.data_type === DATA_TYPE.STRING) return toUtf8String(bytes)
  if (type.data_type === DATA_TYPE.BOOL) return hex === '01'
  if (type.data_type === DATA_TYPE.ADDRESS) return getAddress(`0x${hex}`)

  throw new Error(`Unexpected value type ${type.data_type}`)
}

const toFirmwareSignature = (signature: Signature) =>
  `${signature.r.slice(2)}${signature.s.slice(2)}${signature.v.toString(16)}`

/**
 * Answers like an Ambire Ice running Trezor's firmware (`core/src/apps/ethereum` in
 * trezor-firmware): the same requests, in the same order, with the same signature formats,
 * signing with a real key. It rebuilds what it signs from what the host sent, so a wrong
 * encoding gives a signature that doesn't verify against the original data.
 */
class FakeAmbireIce {
  sentMessageNames: string[] = []

  #deliverToDevice: ((message: HostMessage) => void) | null = null

  #deliverToHost: ((message: DeviceMessage) => void) | null = null

  typedCall = async (name: string, expectedTypes: string[], data: any) => {
    this.sentMessageNames.push(name)
    const response = new Promise<DeviceMessage>((resolve) => {
      this.#deliverToHost = resolve
    })
    const deliverToDevice = this.#deliverToDevice
    this.#deliverToDevice = null
    if (deliverToDevice) deliverToDevice({ name, data })
    else void this.#handle({ name, data })

    const answer = await response
    if (answer.type === 'Failure') {
      throw new AmbireIceDeviceError(answer.message.code, answer.message.message)
    }
    if (!expectedTypes.includes(answer.type)) throw new Error(`Unexpected ${answer.type}`)

    return answer
  }

  /** Sends an answer and waits for the host's next message, as a firmware `call()` does. */
  #ask(answer: DeviceMessage) {
    return new Promise<HostMessage>((resolve) => {
      this.#deliverToDevice = resolve
      this.#reply(answer)
    })
  }

  #reply(answer: DeviceMessage) {
    const deliverToHost = this.#deliverToHost!
    this.#deliverToHost = null
    deliverToHost(answer)
  }

  async #handle({ name, data }: HostMessage) {
    try {
      expect(data.address_n).toEqual(KEY_ADDRESS_N)
      if (name === 'EthereumSignTxEIP1559' || name === 'EthereumSignTx') {
        await this.#signTx(name, data)
      } else if (name === 'EthereumSignMessage') {
        // EIP-191, as the firmware hashes it
        const signature = wallet.signingKey.sign(hashMessage(getBytes(`0x${data.message}`)))
        this.#reply({
          type: 'EthereumMessageSignature',
          message: { address: wallet.address, signature: toFirmwareSignature(signature) }
        })
      } else if (name === 'EthereumSignTypedData') {
        await this.#signTypedData(data)
      } else {
        throw new Error(`Unexpected ${name}`)
      }
    } catch (error: any) {
      this.#reply({
        type: 'Failure',
        message: { code: 'Failure_DataError', message: error.message }
      })
    }
  }

  async #signTx(name: string, request: any) {
    let data = request.data_initial_chunk || ''
    let dataLeft = request.data_length - data.length / 2
    while (dataLeft > 0) {
      const ack = await this.#ask({
        type: 'EthereumTxRequest',
        message: { data_length: Math.min(dataLeft, 1024) }
      })
      expect(ack.name).toBe('EthereumTxAck')
      data += ack.data.data_chunk
      dataLeft -= ack.data.data_chunk.length / 2
    }

    const isEIP1559 = name === 'EthereumSignTxEIP1559'
    const toBigInt = (hex?: string) => BigInt(`0x${hex || '0'}`)
    const tx = Transaction.from({
      type: isEIP1559 ? 2 : 0,
      chainId: BigInt(request.chain_id),
      nonce: Number(toBigInt(request.nonce)),
      gasLimit: toBigInt(request.gas_limit),
      to: request.to ? `0x${request.to}` : null,
      value: toBigInt(request.value),
      data: `0x${data}`,
      ...(isEIP1559
        ? {
            maxFeePerGas: toBigInt(request.max_gas_fee),
            maxPriorityFeePerGas: toBigInt(request.max_priority_fee),
            accessList: []
          }
        : { gasPrice: toBigInt(request.gas_price) })
    })
    const signature = wallet.signingKey.sign(tx.unsignedHash)
    // sign_tx_eip1559.py returns the recovery bit, sign_tx.py the full EIP-155 v, or the
    // recovery bit for chains whose v doesn't fit into an uint32
    const chainId = Number(request.chain_id)
    const signatureV =
      isEIP1559 || chainId > MAX_CHAIN_ID_WITH_FULL_V
        ? signature.yParity
        : signature.v + 2 * chainId + 8

    this.#reply({
      type: 'EthereumTxRequest',
      message: {
        signature_v: signatureV,
        signature_r: signature.r.slice(2),
        signature_s: signature.s.slice(2)
      }
    })
  }

  async #signTypedData(request: any) {
    const structs: Record<string, { name: string; type: FieldType }[]> = {}
    let nextHostMessage: HostMessage | null = null
    const ask = async (answer: DeviceMessage) => {
      nextHostMessage = await this.#ask(answer)
      return nextHostMessage
    }

    // collect_types(): the domain first, then the primary type, each with its struct members
    const collectTypes = async (typeName: string) => {
      if (structs[typeName]) return
      const ack = await ask({ type: 'EthereumTypedDataStructRequest', message: { name: typeName } })
      expect(ack.name).toBe('EthereumTypedDataStructAck')
      structs[typeName] = ack.data.members

      for (const member of ack.data.members) {
        const memberType =
          member.type.data_type === DATA_TYPE.ARRAY ? member.type.entry_type : member.type

        if (memberType.data_type === DATA_TYPE.STRUCT) await collectTypes(memberType.struct_name)
      }
    }
    await collectTypes('EIP712Domain')
    await collectTypes(request.primary_type)

    const getValue = async (path: number[]) => {
      const ack = await ask({
        type: 'EthereumTypedDataValueRequest',
        message: { member_path: path }
      })
      expect(ack.name).toBe('EthereumTypedDataValueAck')
      return ack.data.value as string
    }
    // hash_struct() / get_and_encode_data(): every member, arrays as their length then entries
    const readStruct = async (typeName: string, path: number[]) => {
      const result: Record<string, unknown> = {}
      for (let index = 0; index < structs[typeName]!.length; index++) {
        const { name, type } = structs[typeName]![index]!
        const memberPath = [...path, index]
        if (type.data_type === DATA_TYPE.STRUCT) {
          result[name] = await readStruct(type.struct_name!, memberPath)
        } else if (type.data_type === DATA_TYPE.ARRAY) {
          const size = type.size ?? Number(BigInt(`0x${await getValue(memberPath)}`))
          const entries = []
          for (let entry = 0; entry < size; entry++) {
            const entryPath = [...memberPath, entry]
            entries.push(
              type.entry_type!.data_type === DATA_TYPE.STRUCT
                ? await readStruct(type.entry_type!.struct_name!, entryPath)
                : decodeValue(type.entry_type!, await getValue(entryPath))
            )
          }
          result[name] = entries
        } else {
          result[name] = decodeValue(type, await getValue(memberPath))
        }
      }

      return result
    }
    const domain = await readStruct('EIP712Domain', [0])
    const message = await readStruct(request.primary_type, [1])

    const types = Object.fromEntries(
      Object.entries(structs)
        .filter(([typeName]) => typeName !== 'EIP712Domain')
        .map(([typeName, members]) => [
          typeName,
          members.map(({ name, type }) => ({ name, type: toSolidityType(type) }))
        ])
    )
    if (request.show_message_hash) {
      // The firmware stops when the hash the host shows doesn't match the data it got
      expect(`0x${request.show_message_hash}`).toBe(
        TypedDataEncoder.hashStruct(request.primary_type, types, message)
      )
    }
    const signature = wallet.signingKey.sign(TypedDataEncoder.hash(domain, types, message))
    this.#reply({
      type: 'EthereumTypedDataSignature',
      message: { address: wallet.address, signature: toFirmwareSignature(signature) }
    })
  }
}

const key: ExternalKey = {
  addr: wallet.address,
  type: 'trezor',
  label: 'Ambire Ice Key 1',
  dedicatedToOneSA: false,
  meta: {
    deviceId: 'ambire-ice',
    deviceModel: 'T3T2',
    hdPathTemplate: BIP44_STANDARD_DERIVATION_TEMPLATE,
    index: 0,
    createdAt: 1
  }
}

const makeSigner = (device: FakeAmbireIce) => {
  const walletSDK = new AmbireIceWalletSDK(device as unknown as AmbireIceThpClient)
  const controller = {
    type: 'trezor',
    walletSDK,
    isInitiated: true,
    initialLoadPromise: Promise.resolve(),
    signingCleanup: async () => {}
  } as unknown as TrezorControllerInterface
  const signer = new TrezorSigner(key)
  signer.init(controller)

  return signer
}

describe('Ambire Ice signing through TrezorSigner', () => {
  let device: FakeAmbireIce
  const fetchMock = jest.fn(async () => ({ status: 404 }) as Response)

  beforeEach(() => {
    device = new FakeAmbireIce()
    fetchMock.mockClear()
    global.fetch = fetchMock as unknown as typeof fetch
  })

  test('signs an EIP-1559 contract call, sending its data in chunks', async () => {
    const data = `0x${'ab'.repeat(3000)}`
    const txnRequest = {
      to: '0x1111111111111111111111111111111111111111',
      value: 1000000000000000n,
      data,
      chainId: 137n,
      nonce: 7,
      gasLimit: 250000n,
      maxFeePerGas: 30000000000n,
      maxPriorityFeePerGas: 1000000000n
    }

    const serialized = await makeSigner(device).signRawTransaction(txnRequest)
    const signed = Transaction.from(serialized)

    expect(signed.from).toBe(wallet.address)
    expect(signed.type).toBe(2)
    expect(signed.chainId).toBe(137n)
    expect(signed.data).toBe(data)
    expect(signed.to).toBe(txnRequest.to)
    // 1 KB in the first message, then the firmware asks for the rest 1 KB at a time
    expect(device.sentMessageNames).toEqual([
      'EthereumSignTxEIP1559',
      'EthereumTxAck',
      'EthereumTxAck'
    ])
    // Polygon isn't built into the firmware, so its network definition is fetched
    expect(fetchMock).toHaveBeenCalledWith(
      'https://data.trezor.io/firmware/eth-definitions/chain-id/137/network.dat'
    )
  })

  test('signs a legacy transfer with an EIP-155 signature', async () => {
    const serialized = await makeSigner(device).signRawTransaction({
      to: '0x2222222222222222222222222222222222222222',
      value: 5n,
      data: '0x',
      chainId: 56n,
      nonce: 0,
      gasLimit: 21000n,
      gasPrice: 3000000000n
    })
    const signed = Transaction.from(serialized)

    expect(signed.from).toBe(wallet.address)
    expect(signed.type).toBe(0)
    expect(signed.chainId).toBe(56n)
  })

  test('signs a legacy transaction on a chain whose v the firmware leaves to the host', async () => {
    // Palm: its EIP-155 v doesn't fit into the firmware's uint32
    const serialized = await makeSigner(device).signRawTransaction({
      to: '0x2222222222222222222222222222222222222222',
      value: 5n,
      data: '0x',
      chainId: 11297108109n,
      nonce: 1,
      gasLimit: 21000n,
      gasPrice: 3000000000n
    })
    const signed = Transaction.from(serialized)

    expect(signed.from).toBe(wallet.address)
    expect(signed.chainId).toBe(11297108109n)
  })

  test('signs a message (EIP-191)', async () => {
    const message = 'Sign in to Ambire'
    const signature = await makeSigner(device).signMessage(hexlify(Buffer.from(message)))

    expect(verifyMessage(message, signature)).toBe(wallet.address)
  })

  const domainType = [
    { name: 'name', type: 'string' },
    { name: 'version', type: 'string' },
    { name: 'chainId', type: 'uint256' },
    { name: 'verifyingContract', type: 'address' }
  ]

  test('signs a Safe transaction (EIP-712), showing its hash on the device', async () => {
    const types = {
      EIP712Domain: [
        { name: 'chainId', type: 'uint256' },
        { name: 'verifyingContract', type: 'address' }
      ],
      SafeTx: [
        { name: 'to', type: 'address' },
        { name: 'value', type: 'uint256' },
        { name: 'data', type: 'bytes' },
        { name: 'operation', type: 'uint8' },
        { name: 'safeTxGas', type: 'uint256' },
        { name: 'baseGas', type: 'uint256' },
        { name: 'gasPrice', type: 'uint256' },
        { name: 'gasToken', type: 'address' },
        { name: 'refundReceiver', type: 'address' },
        { name: 'nonce', type: 'uint256' }
      ]
    }
    const domain = { chainId: 1n, verifyingContract: '0x3333333333333333333333333333333333333333' }
    const message = {
      to: '0x4444444444444444444444444444444444444444',
      value: 0n,
      data: '0xa9059cbb00000000000000000000000055555555555555555555555555555555555555550000000000000000000000000000000000000000000000000000000000000064',
      operation: 0,
      safeTxGas: 0n,
      baseGas: 0n,
      gasPrice: 0n,
      gasToken: '0x0000000000000000000000000000000000000000',
      refundReceiver: '0x0000000000000000000000000000000000000000',
      nonce: 12n
    }

    const signature = await makeSigner(device).signTypedData({
      domain,
      types,
      message,
      primaryType: 'SafeTx'
    } as any)

    expect(verifyTypedData(domain, { SafeTx: types.SafeTx }, message, signature)).toBe(
      wallet.address
    )
  })

  test('signs typed data with an array of structs (EIP-712)', async () => {
    const types = {
      EIP712Domain: domainType,
      Call: [
        { name: 'to', type: 'address' },
        { name: 'value', type: 'uint256' },
        { name: 'data', type: 'bytes' }
      ],
      AccountOp: [
        { name: 'account', type: 'address' },
        { name: 'nonce', type: 'uint256' },
        { name: 'calls', type: 'Call[]' },
        { name: 'note', type: 'string' },
        { name: 'delta', type: 'int256' },
        { name: 'flagged', type: 'bool' },
        { name: 'hash', type: 'bytes32' }
      ]
    }
    const domain = {
      name: 'Ambire',
      version: '1',
      chainId: 8453n,
      verifyingContract: '0x6666666666666666666666666666666666666666'
    }
    const message = {
      account: '0x7777777777777777777777777777777777777777',
      nonce: 3n,
      calls: [
        { to: '0x8888888888888888888888888888888888888888', value: 1n, data: '0x' },
        { to: '0x9999999999999999999999999999999999999999', value: 0n, data: '0xdeadbeef' }
      ],
      note: 'Ambire ’Ice’',
      delta: -42n,
      flagged: true,
      hash: `0x${'12'.repeat(32)}`
    }

    const signature = await makeSigner(device).signTypedData({
      domain,
      types,
      message,
      primaryType: 'AccountOp'
    } as any)

    const messageTypes = { Call: types.Call, AccountOp: types.AccountOp }
    expect(verifyTypedData(domain, messageTypes, message, signature)).toBe(wallet.address)
  })

  test('reports a rejection on the device as a Trezor rejection', async () => {
    // The SDK logs the failure, which is expected here
    jest.spyOn(console, 'error').mockImplementation(() => {})
    const rejectingDevice = {
      typedCall: async () => {
        throw new AmbireIceDeviceError('Failure_ActionCancelled', 'Cancelled')
      }
    }
    const walletSDK = new AmbireIceWalletSDK(rejectingDevice as unknown as AmbireIceThpClient)
    const response = await walletSDK.ethereumSignMessage({
      path: KEY_PATH,
      message: '00',
      hex: true
    })

    expect(response).toEqual({
      success: false,
      payload: { error: 'Cancelled', code: 'Failure_ActionCancelled' }
    })
  })
})
