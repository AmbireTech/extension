import { addHexPrefix } from '@ambire-common/utils/addHexPrefix'
import { stripHexPrefix } from '@ambire-common/utils/stripHexPrefix'

import AmbireIceThpClient, {
  AmbireIceDeviceError,
  AmbireIcePairingRequiredError
} from './AmbireIceThpClient'
import {
  encodeTypedDataValue,
  getTypedDataFieldType,
  parseArrayTypeName,
  TypedDataTypes
} from './typedDataEncoding'

const HARDENED_OFFSET = 0x80000000
// Trezor firmware asks for the transaction data in chunks of up to 1 KB
const TX_DATA_CHUNK_SIZE_BYTES = 1024
const TYPED_DATA_RESPONSE_TYPES = [
  'EthereumTypedDataStructRequest',
  'EthereumTypedDataValueRequest',
  'EthereumTypedDataSignature'
]
// The first index of a member path the firmware asks for: the domain or the message
const TYPED_DATA_DOMAIN_ROOT_INDEX = 0
const TYPED_DATA_MESSAGE_ROOT_INDEX = 1

type TypedData = {
  types: TypedDataTypes
  primaryType: string
  domain: any
  message: any
}

/** The transaction fields `TrezorSigner` passes, as for Trezor Connect */
type EthereumTransaction = {
  to?: string | null
  value: string
  gasLimit: string
  gasPrice?: string
  maxFeePerGas?: string
  maxPriorityFeePerGas?: string
  nonce: string
  chainId: number
  data?: string
}

/** A member of the typed data: its type name and its value */
type TypedDataMember = { typeName: string; value: any }

type SdkResponse<T> =
  | { success: true; payload: T }
  | { success: false; payload: { error: string; code?: string } }

type PathParam = string | number[]

const toAddressN = (path: PathParam): number[] => {
  if (Array.isArray(path)) return path

  return path
    .split('/')
    .filter((segment) => segment && segment.toLowerCase() !== 'm')
    .map((segment) => {
      const isHardened = segment.endsWith("'") || segment.endsWith('h')
      const index = Number(isHardened ? segment.slice(0, -1) : segment)
      if (!Number.isInteger(index) || index < 0) throw new Error(`Invalid derivation path: ${path}`)

      return isHardened ? index + HARDENED_OFFSET : index
    })
}

const toSerializedPath = (addressN: number[]) =>
  `m/${addressN
    .map((index) => (index >= HARDENED_OFFSET ? `${index - HARDENED_OFFSET}'` : `${index}`))
    .join('/')}`

/** Hex without the 0x prefix and with an even length, as the protobuf `bytes` fields take it. */
const toEvenHex = (value?: string | null) => {
  if (!value) return ''
  const hex = stripHexPrefix(value)

  return hex.length % 2 ? `0${hex}` : hex
}

/** Trezor firmware rejects numbers with leading zero bytes. */
const toTrimmedHex = (value?: string | null) => {
  let hex = toEvenHex(value)
  while (hex.startsWith('00')) hex = hex.slice(2)

  return hex
}

const toErrorResponse = (error: any): SdkResponse<never> => ({
  success: false,
  payload: {
    error: error?.message || 'The Ambire Ice could not complete the request.',
    code:
      error instanceof AmbireIceDeviceError || error instanceof AmbireIcePairingRequiredError
        ? error.code
        : undefined
  }
})

const withSdkResponse = async <T>(operation: () => Promise<T>): Promise<SdkResponse<T>> => {
  try {
    return { success: true, payload: await operation() }
  } catch (error: any) {
    console.error('Ambire Ice: request failed', error)
    return toErrorResponse(error)
  }
}

/**
 * Signed network and token descriptions the firmware needs for chains (and tokens) it doesn't
 * know by itself, from the same place Trezor Connect gets them. The firmware accepts Trezor's
 * production signatures on them in every build.
 */
const fetchEthereumDefinitions = async (chainId: number, contractAddress?: string) => {
  const baseUrl = `https://data.trezor.io/firmware/eth-definitions/chain-id/${chainId}`
  const fetchDefinition = async (fileName: string) => {
    try {
      const response = await fetch(`${baseUrl}/${fileName}`)
      if (response.status === 200) return Buffer.from(await response.arrayBuffer())
      if (response.status !== 404)
        console.error(`Ambire Ice: ${fileName} returned ${response.status}`)
    } catch (error) {
      // The device itself tells the user if it needed the missing definition
      console.error(`Ambire Ice: failed to fetch ${fileName}`, error)
    }

    return undefined
  }

  const [encodedNetwork, encodedToken] = await Promise.all([
    fetchDefinition('network.dat'),
    // Without the 0x prefix, as Trezor Connect requests it, the prefixed URL is always a 404
    contractAddress
      ? fetchDefinition(`token-${stripHexPrefix(contractAddress).toLowerCase()}.dat`)
      : undefined
  ])

  return { encoded_network: encodedNetwork, encoded_token: encodedToken }
}

const isEIP1559Transaction = (transaction: EthereumTransaction) =>
  typeof transaction.maxFeePerGas === 'string'

/**
 * `EthereumSignTxEIP1559` or `EthereumSignTx` (legacy), with the first chunk of the data. The
 * numbers go as big-endian hex without leading zero bytes, the firmware rejects them otherwise.
 */
const getSignTxRequest = (
  transaction: EthereumTransaction,
  addressN: number[],
  dataHex: string,
  definitions?: Awaited<ReturnType<typeof fetchEthereumDefinitions>>
) => {
  const fields = {
    address_n: addressN,
    chain_id: transaction.chainId,
    nonce: toTrimmedHex(transaction.nonce),
    gas_limit: toTrimmedHex(transaction.gasLimit),
    // Without the 0x prefix, as Trezor Connect sends it
    to: transaction.to ? stripHexPrefix(transaction.to) : undefined,
    value: toTrimmedHex(transaction.value),
    data_length: dataHex.length / 2,
    data_initial_chunk: dataHex.slice(0, TX_DATA_CHUNK_SIZE_BYTES * 2),
    definitions
  }
  if (!isEIP1559Transaction(transaction)) {
    return {
      name: 'EthereumSignTx',
      fields: { ...fields, gas_price: toTrimmedHex(transaction.gasPrice) }
    }
  }

  return {
    name: 'EthereumSignTxEIP1559',
    fields: {
      ...fields,
      max_gas_fee: toTrimmedHex(transaction.maxFeePerGas),
      max_priority_fee: toTrimmedHex(transaction.maxPriorityFeePerGas),
      access_list: []
    }
  }
}

/**
 * The firmware returns the full EIP-155 `v` for a legacy transaction, but only the recovery bit
 * (0 or 1) for an EIP-1559 one and for a legacy one on a chain whose `v` doesn't fit in an uint32.
 * A legacy transaction needs the EIP-155 `v` (recovery bit + chain id * 2 + 35).
 */
const toTransactionV = (signatureV: number, transaction: EthereumTransaction) => {
  const isRecoveryBit = signatureV <= 1
  if (isEIP1559Transaction(transaction) || !isRecoveryBit) return signatureV

  return signatureV + 2 * transaction.chainId + 35
}

const getTypedDataRoot = (typedData: TypedData, rootIndex: number | undefined): TypedDataMember => {
  if (rootIndex === TYPED_DATA_DOMAIN_ROOT_INDEX) {
    return { typeName: 'EIP712Domain', value: typedData.domain }
  }
  if (rootIndex === TYPED_DATA_MESSAGE_ROOT_INDEX) {
    return { typeName: typedData.primaryType, value: typedData.message }
  }

  throw new Error(`The device asked for an unknown part of the typed data (${rootIndex})`)
}

/** An array entry by its position, or a struct member by its position in the struct's type */
const getTypedDataChild = (
  parent: TypedDataMember,
  index: number,
  types: TypedDataTypes
): TypedDataMember => {
  const arrayType = parseArrayTypeName(parent.typeName)
  if (arrayType) return { typeName: arrayType.entryTypeName, value: parent.value?.[index] }

  const memberDefinition = types[parent.typeName]?.[index]
  if (!memberDefinition) {
    throw new Error(`${parent.typeName} has no member ${index} in the typed data`)
  }

  return { typeName: memberDefinition.type, value: parent.value?.[memberDefinition.name] }
}

/**
 * The member at the path the firmware asks for: the root (the domain or the message), then the
 * position of a struct member or an array entry at each level.
 */
const getTypedDataMember = (typedData: TypedData, memberPath: number[]): TypedDataMember => {
  const [rootIndex, ...childIndexes] = memberPath

  return childIndexes.reduce(
    (parent, index) => {
      const child = getTypedDataChild(parent, index, typedData.types)
      if (child.value === undefined || child.value === null) {
        throw new Error(`A value is missing in the typed data (${memberPath.join('.')})`)
      }

      return child
    },
    getTypedDataRoot(typedData, rootIndex)
  )
}

/**
 * The subset of the Trezor Connect API that `TrezorSigner` and `TrezorKeyIterator` use
 * (`TrezorWalletSDK`), answered by an Ambire Ice over WebUSB instead of the Trezor Connect
 * popup, with the same `{ success, payload }` responses.
 */
class AmbireIceWalletSDK {
  #client: AmbireIceThpClient

  constructor(client: AmbireIceThpClient) {
    this.#client = client
  }

  ethereumGetAddress({ path, showOnTrezor }: { path: PathParam; showOnTrezor?: boolean }) {
    return withSdkResponse(async () => {
      const addressN = toAddressN(path)
      const { message } = await this.#client.typedCall('EthereumGetAddress', ['EthereumAddress'], {
        address_n: addressN,
        show_display: !!showOnTrezor
      })

      return {
        address: message.address,
        path: addressN,
        serializedPath: toSerializedPath(addressN)
      }
    })
  }

  ethereumGetPublicKey(
    params:
      | { path: PathParam; showOnTrezor?: boolean }
      | { bundle: { path: PathParam; showOnTrezor?: boolean }[] }
  ) {
    const getPublicKey = async ({
      path,
      showOnTrezor
    }: {
      path: PathParam
      showOnTrezor?: boolean
    }) => {
      const addressN = toAddressN(path)
      const { message } = await this.#client.typedCall(
        'EthereumGetPublicKey',
        ['EthereumPublicKey'],
        { address_n: addressN, show_display: !!showOnTrezor }
      )

      return {
        path: addressN,
        serializedPath: toSerializedPath(addressN),
        xpub: message.xpub,
        chainCode: message.node.chain_code,
        childNum: message.node.child_num,
        publicKey: message.node.public_key,
        fingerprint: message.node.fingerprint,
        depth: message.node.depth
      }
    }

    if ('bundle' in params) {
      return withSdkResponse(async () => {
        const publicKeys = []
        // One at a time, the device answers one request at a time anyway

        for (const item of params.bundle) publicKeys.push(await getPublicKey(item))

        return publicKeys
      })
    }

    return withSdkResponse(() => getPublicKey(params))
  }

  ethereumSignTransaction({
    path,
    transaction
  }: {
    path: PathParam
    transaction: EthereumTransaction
  }) {
    return withSdkResponse(async () => {
      const dataHex = toEvenHex(transaction.data)
      // Ethereum mainnet is built into the firmware, contract calls may still need a token
      const definitions =
        transaction.chainId === 1 && !dataHex
          ? undefined
          : await fetchEthereumDefinitions(
              transaction.chainId,
              dataHex && transaction.to ? transaction.to : undefined
            )
      const { name, fields } = getSignTxRequest(transaction, toAddressN(path), dataHex, definitions)

      // The request carries the first chunk of the data, the firmware asks for the rest by size
      let sentDataHexLength = fields.data_initial_chunk.length
      let deviceRequest = await this.#client.typedCall(name, ['EthereumTxRequest'], fields)
      while (deviceRequest.message.data_length) {
        const chunkEnd = sentDataHexLength + deviceRequest.message.data_length * 2
        const dataChunk = dataHex.slice(sentDataHexLength, chunkEnd)
        sentDataHexLength = chunkEnd

        deviceRequest = await this.#client.typedCall('EthereumTxAck', ['EthereumTxRequest'], {
          data_chunk: dataChunk
        })
      }

      const { signature_v: signatureV, signature_r: r, signature_s: s } = deviceRequest.message
      if (signatureV == null || r == null || s == null) {
        throw new Error('The Ambire Ice returned an incomplete signature.')
      }
      const v = toTransactionV(signatureV, transaction)

      return { v: `0x${v.toString(16)}`, r: addHexPrefix(r), s: addHexPrefix(s) }
    })
  }

  ethereumSignMessage({ path, message, hex }: { path: PathParam; message: string; hex?: boolean }) {
    return withSdkResponse(async () => {
      const { message: signed } = await this.#client.typedCall(
        'EthereumSignMessage',
        ['EthereumMessageSignature'],
        {
          address_n: toAddressN(path),
          message: hex ? toEvenHex(message) : Buffer.from(message, 'utf8').toString('hex')
        }
      )

      return { address: signed.address, signature: signed.signature }
    })
  }

  ethereumSignTypedData({
    path,
    data,
    metamask_v4_compat: metamaskV4Compat,
    message_hash: messageHash
  }: {
    path: PathParam
    data: TypedData
    metamask_v4_compat: boolean
    message_hash?: string
  }) {
    return withSdkResponse(async () => {
      // The firmware asks for each struct type, then for each atomic value, and then signs
      let deviceRequest = await this.#client.typedCall(
        'EthereumSignTypedData',
        TYPED_DATA_RESPONSE_TYPES,
        {
          address_n: toAddressN(path),
          primary_type: data.primaryType,
          metamask_v4_compat: metamaskV4Compat,
          // Safe transactions also show the hash, to compare with the one other owners see
          show_message_hash: data.primaryType === 'SafeTx' ? messageHash : undefined
        }
      )
      while (deviceRequest.type !== 'EthereumTypedDataSignature') {
        deviceRequest = await this.#answerTypedDataRequest(deviceRequest, data)
      }

      return {
        address: deviceRequest.message.address,
        signature: addHexPrefix(deviceRequest.message.signature)
      }
    })
  }

  #answerTypedDataRequest(deviceRequest: { type: string; message: any }, typedData: TypedData) {
    if (deviceRequest.type === 'EthereumTypedDataStructRequest') {
      const structName: string = deviceRequest.message.name
      const structMembers = typedData.types[structName]
      if (!structMembers) throw new Error(`Type ${structName} is missing in the typed data`)

      return this.#client.typedCall('EthereumTypedDataStructAck', TYPED_DATA_RESPONSE_TYPES, {
        members: structMembers.map((member) => ({
          name: member.name,
          type: getTypedDataFieldType(member.type, typedData.types)
        }))
      })
    }

    const { typeName, value } = getTypedDataMember(typedData, deviceRequest.message.member_path)

    return this.#client.typedCall('EthereumTypedDataValueAck', TYPED_DATA_RESPONSE_TYPES, {
      value: encodeTypedDataValue(typeName, typedData.types, value)
    })
  }
}

export default AmbireIceWalletSDK
