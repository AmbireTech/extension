import { getAddress, getBigInt, getBytes, hexlify, toBeHex, toTwos, toUtf8Bytes } from 'ethers'

import { stripHexPrefix } from '@ambire-common/utils/stripHexPrefix'

/**
 * Typed data (EIP-712) as the firmware asks for it when it signs: the type of each struct
 * (`EthereumTypedDataStructAck`) and each atomic value by its path (`EthereumTypedDataValueAck`).
 * Written from `messages-ethereum-eip712.proto` in trezor-firmware and the EIP-712 spec.
 */

/** `EthereumTypedDataStructAck.EthereumDataType` */
const DATA_TYPE = {
  UINT: 1,
  INT: 2,
  BYTES: 3,
  STRING: 4,
  BOOL: 5,
  ADDRESS: 6,
  ARRAY: 7,
  STRUCT: 8
} as const

/** `EthereumTypedDataStructAck.EthereumFieldType` */
export type TypedDataFieldType = {
  data_type: number
  /** Bytes for numbers and `bytesN`, the length of fixed arrays, the member count of structs */
  size?: number
  entry_type?: TypedDataFieldType
  struct_name?: string
}

export type TypedDataTypes = Record<string, { name: string; type: string }[]>

const ATOMIC_TYPES_WITHOUT_SIZE: Record<string, number> = {
  string: DATA_TYPE.STRING,
  bool: DATA_TYPE.BOOL,
  address: DATA_TYPE.ADDRESS,
  bytes: DATA_TYPE.BYTES
}
const MAX_SIZE_BYTES = 32
const BITS_PER_BYTE = 8
// The firmware reads the length of a dynamic array as an uint16
const ARRAY_LENGTH_SIZE_BYTES = 2

/** The number after a type's prefix, e.g. 256 for `uint256`, or null if there's none. */
const getSizeSuffix = (typeName: string, prefix: string) => {
  if (!typeName.startsWith(prefix)) return null
  const suffix = typeName.slice(prefix.length)
  const size = Number(suffix)

  return suffix && String(size) === suffix ? size : null
}

const isValidSize = (sizeBytes: number) =>
  Number.isInteger(sizeBytes) && sizeBytes >= 1 && sizeBytes <= MAX_SIZE_BYTES

/** `uintN` and `intN` as their data type and size in bytes, or null for other types. */
const getIntegerFieldType = (typeName: string): TypedDataFieldType | null => {
  const unsignedBits = getSizeSuffix(typeName, 'uint')
  const signedBits = getSizeSuffix(typeName, 'int')
  const bits = unsignedBits ?? signedBits
  if (bits === null) return null

  const sizeBytes = bits / BITS_PER_BYTE
  if (!isValidSize(sizeBytes)) throw new Error(`Unsupported typed data type: ${typeName}`)

  return { data_type: unsignedBits !== null ? DATA_TYPE.UINT : DATA_TYPE.INT, size: sizeBytes }
}

/**
 * Splits an array type into its entry type and fixed length, e.g. `Call[2]` into `Call` and 2,
 * or `Call[]` into `Call` and no length. Null for a type that isn't an array.
 */
export const parseArrayTypeName = (typeName: string) => {
  if (!typeName.endsWith(']')) return null

  const openingBracketIndex = typeName.lastIndexOf('[')
  if (openingBracketIndex < 1) throw new Error(`Invalid typed data type: ${typeName}`)

  const lengthText = typeName.slice(openingBracketIndex + 1, -1)
  const length = lengthText ? Number(lengthText) : undefined
  if (length !== undefined && (String(length) !== lengthText || length < 1)) {
    throw new Error(`Invalid typed data type: ${typeName}`)
  }

  return { entryTypeName: typeName.slice(0, openingBracketIndex), length }
}

/** How the firmware describes a member's type, e.g. `uint256` as UINT of 32 bytes. */
export const getTypedDataFieldType = (
  typeName: string,
  types: TypedDataTypes
): TypedDataFieldType => {
  const arrayType = parseArrayTypeName(typeName)
  if (arrayType) {
    return {
      data_type: DATA_TYPE.ARRAY,
      size: arrayType.length,
      entry_type: getTypedDataFieldType(arrayType.entryTypeName, types)
    }
  }

  const atomicDataType = ATOMIC_TYPES_WITHOUT_SIZE[typeName]
  if (atomicDataType) return { data_type: atomicDataType }

  const integerType = getIntegerFieldType(typeName)
  if (integerType) return integerType

  const fixedBytesSize = getSizeSuffix(typeName, 'bytes')
  if (fixedBytesSize !== null) {
    if (!isValidSize(fixedBytesSize)) throw new Error(`Unsupported typed data type: ${typeName}`)

    return { data_type: DATA_TYPE.BYTES, size: fixedBytesSize }
  }

  const structMembers = types[typeName]
  if (structMembers) {
    return { data_type: DATA_TYPE.STRUCT, size: structMembers.length, struct_name: typeName }
  }

  throw new Error(`Type ${typeName} is missing in the typed data`)
}

const encodeUnsigned = (value: unknown, sizeBytes: number) => {
  const number = getBigInt(value as any)
  if (number < 0n) throw new Error(`A negative value in an unsigned typed data field: ${number}`)

  return getBytes(toBeHex(number, sizeBytes))
}

const encodeSigned = (value: unknown, sizeBytes: number) =>
  getBytes(toBeHex(toTwos(getBigInt(value as any), sizeBytes * BITS_PER_BYTE), sizeBytes))

const encodeBytes = (value: unknown, sizeBytes?: number) => {
  const bytes = getBytes(value as string)
  if (sizeBytes !== undefined && bytes.length !== sizeBytes) {
    throw new Error(`A typed data value of ${bytes.length} bytes where ${sizeBytes} are expected`)
  }

  return bytes
}

const VALUE_ENCODERS: Record<number, (value: unknown, sizeBytes?: number) => Uint8Array> = {
  [DATA_TYPE.UINT]: (value, sizeBytes) => encodeUnsigned(value, sizeBytes!),
  [DATA_TYPE.INT]: (value, sizeBytes) => encodeSigned(value, sizeBytes!),
  [DATA_TYPE.BYTES]: encodeBytes,
  [DATA_TYPE.STRING]: (value) => toUtf8Bytes(value as string),
  // Any truthy value is true, the same as when the app hashes typed data with ethers
  [DATA_TYPE.BOOL]: (value) => Uint8Array.of(value ? 1 : 0),
  [DATA_TYPE.ADDRESS]: (value) => getBytes(getAddress(value as string))
}

/**
 * Encodes a value the firmware asks for, as hex without the `0x` prefix: an atomic value in
 * exactly the bytes its type takes (a dynamic one in its own length), an array as its length.
 */
export const encodeTypedDataValue = (
  typeName: string,
  types: TypedDataTypes,
  value: unknown
): string => {
  if (parseArrayTypeName(typeName)) {
    if (!Array.isArray(value)) throw new Error(`The typed data value of ${typeName} isn't an array`)

    return stripHexPrefix(hexlify(encodeUnsigned(value.length, ARRAY_LENGTH_SIZE_BYTES)))
  }

  const fieldType = getTypedDataFieldType(typeName, types)
  const encode = VALUE_ENCODERS[fieldType.data_type]
  if (!encode) throw new Error(`The device can't ask for the value of a struct (${typeName})`)

  return stripHexPrefix(hexlify(encode(value, fieldType.size)))
}
