/**
 * @jest-environment node
 */
import { describe, expect, test } from '@jest/globals'

import {
  encodeTypedDataValue,
  getTypedDataFieldType,
  parseArrayTypeName
} from './typedDataEncoding'

const types = {
  Call: [
    { name: 'to', type: 'address' },
    { name: 'data', type: 'bytes' }
  ]
}

describe('parseArrayTypeName', () => {
  test('splits dynamic, fixed and nested arrays', () => {
    expect(parseArrayTypeName('Call[]')).toEqual({ entryTypeName: 'Call', length: undefined })
    expect(parseArrayTypeName('uint8[3]')).toEqual({ entryTypeName: 'uint8', length: 3 })
    expect(parseArrayTypeName('Call[2][]')).toEqual({ entryTypeName: 'Call[2]', length: undefined })
  })

  test('returns null for a type that is not an array', () => {
    expect(parseArrayTypeName('uint256')).toBeNull()
  })

  test.each(['[]', 'uint8[0]', 'uint8[x]', 'uint8[03]'])('rejects %s', (typeName) => {
    expect(() => parseArrayTypeName(typeName)).toThrow()
  })
})

describe('getTypedDataFieldType', () => {
  test.each([
    ['uint8', { data_type: 1, size: 1 }],
    ['uint256', { data_type: 1, size: 32 }],
    ['int64', { data_type: 2, size: 8 }],
    ['bytes', { data_type: 3 }],
    ['bytes32', { data_type: 3, size: 32 }],
    ['string', { data_type: 4 }],
    ['bool', { data_type: 5 }],
    ['address', { data_type: 6 }],
    ['Call', { data_type: 8, size: 2, struct_name: 'Call' }],
    [
      'Call[]',
      { data_type: 7, size: undefined, entry_type: { data_type: 8, size: 2, struct_name: 'Call' } }
    ],
    ['uint16[4]', { data_type: 7, size: 4, entry_type: { data_type: 1, size: 2 } }]
  ])('%s', (typeName, fieldType) => {
    expect(getTypedDataFieldType(typeName, types)).toEqual(fieldType)
  })

  test.each(['uint', 'uint7', 'uint264', 'bytes0', 'bytes33', 'Missing'])(
    'rejects %s',
    (typeName) => {
      expect(() => getTypedDataFieldType(typeName, types)).toThrow()
    }
  )
})

describe('encodeTypedDataValue', () => {
  test('pads integers to their size, signed ones in two’s complement', () => {
    expect(encodeTypedDataValue('uint16', types, 1)).toBe('0001')
    expect(encodeTypedDataValue('uint256', types, '0x0a')).toBe(`${'00'.repeat(31)}0a`)
    expect(encodeTypedDataValue('int8', types, -1n)).toBe('ff')
    expect(encodeTypedDataValue('int16', types, '-42')).toBe('ffd6')
  })

  test('rejects integers out of range for their type', () => {
    expect(() => encodeTypedDataValue('uint8', types, 256)).toThrow()
    expect(() => encodeTypedDataValue('uint8', types, -1)).toThrow()
    expect(() => encodeTypedDataValue('int8', types, 128)).toThrow()
  })

  test('encodes bytes, strings, booleans and addresses', () => {
    expect(encodeTypedDataValue('bytes', types, '0x')).toBe('')
    expect(encodeTypedDataValue('bytes4', types, '0xdeadbeef')).toBe('deadbeef')
    expect(encodeTypedDataValue('string', types, 'Ice ’')).toBe('49636520e28099')
    expect(encodeTypedDataValue('bool', types, true)).toBe('01')
    expect(encodeTypedDataValue('bool', types, false)).toBe('00')
    expect(
      encodeTypedDataValue('address', types, '0x000000000000000000000000000000000000dead')
    ).toBe('000000000000000000000000000000000000dead')
  })

  test('rejects fixed bytes of another length', () => {
    expect(() => encodeTypedDataValue('bytes4', types, '0xdead')).toThrow()
  })

  test('encodes an array as its length, in 2 bytes', () => {
    expect(encodeTypedDataValue('Call[]', types, [{}, {}, {}])).toBe('0003')
    expect(() => encodeTypedDataValue('Call[]', types, 'not an array')).toThrow()
  })

  test('rejects a struct, the device asks only for its members', () => {
    expect(() => encodeTypedDataValue('Call', types, {})).toThrow()
  })
})
