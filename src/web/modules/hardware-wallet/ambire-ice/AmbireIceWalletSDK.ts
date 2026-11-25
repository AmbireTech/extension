import { addHexPrefix } from '@ambire-common/utils/addHexPrefix'
import { stripHexPrefix } from '@ambire-common/utils/stripHexPrefix'
import {
  encodeData,
  getFieldType,
  parseArrayType
} from '@trezor/connect/lib/api/ethereum/ethereumSignTypedData'

import AmbireIceThpClient, {
  AmbireIceDeviceError,
  AmbireIcePairingRequiredError
} from './AmbireIceThpClient'

const HARDENED_OFFSET = 0x80000000
// Trezor firmware asks for the transaction data in chunks of up to 1 KB
const TX_DATA_CHUNK_SIZE_BYTES = 1024
const TYPED_DATA_RESPONSE_TYPES = [
  'EthereumTypedDataStructRequest',
  'EthereumTypedDataValueRequest',
  'EthereumTypedDataSignature'
]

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
    transaction: tx
  }: {
    path: PathParam
    transaction: {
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
  }) {
    return withSdkResponse(async () => {
      const addressN = toAddressN(path)
      const data = toEvenHex(tx.data)
      const isEIP1559 = typeof tx.maxFeePerGas === 'string'
      // Ethereum mainnet is built into the firmware, contract calls may still need a token
      const definitions =
        tx.chainId === 1 && !data
          ? undefined
          : await fetchEthereumDefinitions(tx.chainId, data && tx.to ? tx.to : undefined)

      const commonFields = {
        address_n: addressN,
        chain_id: tx.chainId,
        nonce: toTrimmedHex(tx.nonce),
        gas_limit: toTrimmedHex(tx.gasLimit),
        // Without the 0x prefix, as Trezor Connect sends it
        to: tx.to ? stripHexPrefix(tx.to) : undefined,
        value: toTrimmedHex(tx.value),
        data_length: data.length / 2,
        data_initial_chunk: data.slice(0, TX_DATA_CHUNK_SIZE_BYTES * 2),
        definitions
      }
      const request = isEIP1559
        ? {
            name: 'EthereumSignTxEIP1559',
            fields: {
              ...commonFields,
              max_gas_fee: toTrimmedHex(tx.maxFeePerGas),
              max_priority_fee: toTrimmedHex(tx.maxPriorityFeePerGas),
              access_list: []
            }
          }
        : {
            name: 'EthereumSignTx',
            fields: { ...commonFields, gas_price: toTrimmedHex(tx.gasPrice) }
          }

      let remainingData = data.slice(TX_DATA_CHUNK_SIZE_BYTES * 2)
      let response = await this.#client.typedCall(
        request.name,
        ['EthereumTxRequest'],
        request.fields
      )
      while (response.message.data_length) {
        const chunkLength = response.message.data_length * 2
        const dataChunk = remainingData.slice(0, chunkLength)
        remainingData = remainingData.slice(chunkLength)

        response = await this.#client.typedCall('EthereumTxAck', ['EthereumTxRequest'], {
          data_chunk: dataChunk
        })
      }

      const { signature_v: signatureV, signature_r: r, signature_s: s } = response.message
      if (signatureV == null || r == null || s == null) {
        throw new Error('The Ambire Ice returned an incomplete signature.')
      }
      // Legacy transactions get an EIP-155 `v`, the firmware returns only the recovery bit
      const v = !isEIP1559 && signatureV <= 1 ? signatureV + 2 * tx.chainId + 35 : signatureV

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
    data: {
      types: Record<string, { name: string; type: string }[]>
      primaryType: string
      domain: any
      message: any
    }
    metamask_v4_compat: boolean
    message_hash?: string
  }) {
    return withSdkResponse(async () => {
      const { types, primaryType, domain, message } = data

      let response = await this.#client.typedCall(
        'EthereumSignTypedData',
        TYPED_DATA_RESPONSE_TYPES,
        {
          address_n: toAddressN(path),
          primary_type: primaryType,
          metamask_v4_compat: metamaskV4Compat,
          // Safe transactions also show the hash, to compare with the one other owners see
          show_message_hash: primaryType === 'SafeTx' ? messageHash : undefined
        }
      )

      while (response.type === 'EthereumTypedDataStructRequest') {
        const typeDefinition = types[response.message.name]
        if (!typeDefinition)
          throw new Error(`Type ${response.message.name} is missing in the typed data`)

        response = await this.#client.typedCall(
          'EthereumTypedDataStructAck',
          TYPED_DATA_RESPONSE_TYPES,
          {
            members: typeDefinition.map(({ name, type }) => ({
              name,
              type: getFieldType(type, types as any)
            }))
          }
        )
      }

      while (response.type === 'EthereumTypedDataValueRequest') {
        const [rootIndex, ...nestedMemberPath] = response.message.member_path as number[]
        let memberData = rootIndex === 0 ? domain : message
        let memberTypeName = rootIndex === 0 ? 'EIP712Domain' : primaryType

        for (const index of nestedMemberPath) {
          if (Array.isArray(memberData)) {
            memberTypeName = parseArrayType(memberTypeName).entryTypeName
            memberData = memberData[index]
          } else {
            const memberTypeDefinition = types[memberTypeName]![index]!
            memberTypeName = memberTypeDefinition.type
            memberData = memberData?.[memberTypeDefinition.name]
          }
          if (memberData === null || memberData === undefined) {
            throw new Error(
              `A value is missing in the typed data (${response.message.member_path})`
            )
          }
        }

        response = await this.#client.typedCall(
          'EthereumTypedDataValueAck',
          ['EthereumTypedDataValueRequest', 'EthereumTypedDataSignature'],
          {
            value: Array.isArray(memberData)
              ? encodeData('uint16', memberData.length)
              : encodeData(memberTypeName, memberData)
          }
        )
      }

      return {
        address: response.message.address,
        signature: addHexPrefix(response.message.signature)
      }
    })
  }
}

export default AmbireIceWalletSDK
