/**
 * @jest-environment node
 */
import { describe, expect, test } from '@jest/globals'

import { createAmbireIceProtobuf } from './protobuf'

// The ids in `messages.proto` and `messages-thp.proto` of the Ambire Ice firmware
const MESSAGE_ID = {
  Failure: 3,
  ButtonRequest: 26,
  GetFeatures: 55,
  EthereumTxRequest: 59,
  EthereumSignTxEIP1559: 452,
  EthereumTypedDataValueAck: 468,
  ThpPairingRequest: 1008,
  ThpCredentialRequest: 1016
}

describe('createAmbireIceProtobuf', () => {
  const protobuf = createAmbireIceProtobuf()

  test.each([
    'GetFeatures',
    'EthereumSignTxEIP1559',
    'EthereumTypedDataValueAck',
    'ThpPairingRequest',
    'ThpCredentialRequest'
  ] as const)('sends %s with its id from the firmware', (name) => {
    expect(protobuf.findSchema(name).messageType).toBe(MESSAGE_ID[name])
  })

  test('does not send a message with a required field missing', () => {
    expect(() => protobuf.encode('ThpPairingRequest', { app_name: 'Ambire' })).toThrow(
      'required field not set'
    )
  })

  test('round-trips a transaction, with bytes as hex and the network definitions', () => {
    const request = {
      address_n: [2147483692, 2147483708, 2147483648, 0, 0],
      nonce: '07',
      max_gas_fee: '06fc23ac00',
      max_priority_fee: '3b9aca00',
      gas_limit: '03d090',
      to: '1111111111111111111111111111111111111111',
      value: '038d7ea4c68000',
      data_initial_chunk: 'abab',
      data_length: 2,
      chain_id: 137,
      access_list: [],
      definitions: { encoded_network: Buffer.from('0102', 'hex') }
    }

    const { messageType, message } = protobuf.encode('EthereumSignTxEIP1559', request)
    const decoded = protobuf.decode(messageType, message)

    expect(decoded.type).toBe('EthereumSignTxEIP1559')
    expect(decoded.message).toMatchObject({
      ...request,
      definitions: { encoded_network: '0102' }
    })
  })

  test('sends a zero (the first nonce, no value) as empty bytes in a required field', () => {
    const { messageType, message } = protobuf.encode('EthereumSignTx', {
      address_n: [2147483692, 2147483708, 2147483648, 0, 0],
      nonce: '',
      gas_price: '3b9aca00',
      gas_limit: '5208',
      to: '2222222222222222222222222222222222222222',
      value: '',
      data_length: 0,
      chain_id: 56
    })

    expect(protobuf.decode(messageType, message).message).toMatchObject({ nonce: '', value: '' })
  })

  test('decodes the device answers the signing code reads', () => {
    const txRequest = protobuf.encode('EthereumTxRequest', {
      signature_v: 1,
      signature_r: '12'.repeat(32),
      signature_s: '34'.repeat(32)
    })
    expect(protobuf.decode(MESSAGE_ID.EthereumTxRequest, txRequest.message)).toEqual({
      type: 'EthereumTxRequest',
      message: expect.objectContaining({
        data_length: null,
        signature_v: 1,
        signature_r: '12'.repeat(32),
        signature_s: '34'.repeat(32)
      })
    })

    const failure = protobuf.encode('Failure', {
      code: 'Failure_ActionCancelled',
      message: 'Cancelled'
    })
    expect(protobuf.decode(MESSAGE_ID.Failure, failure.message).message).toEqual({
      code: 'Failure_ActionCancelled',
      message: 'Cancelled'
    })
  })

  test('encodes the handshake payload, which has no id of its own', () => {
    const { message } = protobuf.encode('ThpHandshakeCompletionReqNoisePayload', {
      host_pairing_credential: 'abcd'
    })

    expect(message.length).toBeGreaterThan(0)
  })

  test('does not load the messages of other coins', () => {
    expect(() => protobuf.encode('GetAddress', {})).toThrow()
  })
})
