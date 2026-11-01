/**
 * @jest-environment node
 */
import { beforeAll, describe, expect, test } from '@jest/globals'
import { decodeMessage, encodeMessage, loadDefinitions, parseConfigure } from '@trezor/protobuf'
import messagesJson from '@trezor/protobuf/messages.json'
import { thp } from '@trezor/protocol'

import TrezorProtobufCodec from './TrezorProtobufCodec'

const HARDENED = 0x80000000
const ADDRESS_N = [44 + HARDENED, 60 + HARDENED, HARDENED, 0, 0]
const ADDRESS = '0xE52b0b793b4fE507b7450b0eb9620A08f0536268'

// @trezor/protobuf (protobufjs) is the reference: it can't run in the extension, as it compiles
// messages with `new Function`, but it can here
let reference: ReturnType<typeof parseConfigure>
const codec = new TrezorProtobufCodec([messagesJson as any, thp.getProtobufDefinitions() as any])

beforeAll(async () => {
  reference = parseConfigure(messagesJson as any)
  await loadDefinitions(reference, 'thp', thp.getProtobufDefinitions as any)
})

/** Everything the Ambire Ice client sends. */
const SENT_MESSAGES: [string, Record<string, unknown>][] = [
  ['GetFeatures', {}],
  ['ButtonAck', {}],
  ['ThpEndRequest', {}],
  ['ThpCreateNewSession', { on_device: true }],
  ['ThpCreateNewSession', { passphrase: '' }],
  ['ThpPairingRequest', { host_name: 'Ambire Wallet', app_name: 'Ambire’s extension' }],
  ['ThpSelectMethod', { selected_pairing_method: 2 }],
  ['ThpCodeEntryChallenge', { challenge: 'ab'.repeat(32) }],
  ['ThpCodeEntryCpaceHostTag', { tag: 'ab'.repeat(32), cpace_host_public_key: 'cd'.repeat(32) }],
  [
    'ThpCredentialRequest',
    { autoconnect: false, host_static_public_key: 'ab'.repeat(32), credential: 'ee'.repeat(40) }
  ],
  ['ThpHandshakeCompletionReqNoisePayload', { host_pairing_credential: Buffer.alloc(30, 9) }],
  ['EthereumGetAddress', { address_n: ADDRESS_N, show_display: false }],
  ['EthereumGetPublicKey', { address_n: ADDRESS_N.slice(0, 4), show_display: false }],
  [
    'EthereumSignTxEIP1559',
    {
      address_n: ADDRESS_N,
      chain_id: 137,
      nonce: '',
      gas_limit: '5208',
      to: '11'.repeat(20),
      value: '038d7ea4c68000',
      data_length: 4,
      data_initial_chunk: 'a9059cbb',
      definitions: { encoded_network: Buffer.from([1, 2, 3]), encoded_token: undefined },
      max_gas_fee: '06fc23ac00',
      max_priority_fee: '3b9aca00',
      access_list: [{ address: `0x${'22'.repeat(20)}`, storage_keys: ['33'.repeat(32)] }]
    }
  ],
  [
    'EthereumSignTx',
    {
      address_n: ADDRESS_N,
      chain_id: '18446744073709551615',
      nonce: '01',
      gas_limit: '5208',
      value: '',
      data_length: 0,
      data_initial_chunk: '',
      gas_price: '3b9aca00'
    }
  ],
  ['EthereumTxAck', { data_chunk: 'ab'.repeat(1024) }],
  ['EthereumSignMessage', { address_n: ADDRESS_N, message: '68656c6c6f' }],
  [
    'EthereumSignTypedData',
    {
      address_n: ADDRESS_N,
      primary_type: 'SafeTx',
      metamask_v4_compat: true,
      show_message_hash: 'ab'.repeat(32)
    }
  ],
  [
    'EthereumTypedDataStructAck',
    {
      members: [
        { name: 'to', type: { data_type: 6 } },
        {
          name: 'amounts',
          type: { data_type: 7, size: 3, entry_type: { data_type: 1, size: 32 } }
        },
        { name: 'nested', type: { data_type: 8, struct_name: 'Foo' } }
      ]
    }
  ],
  ['EthereumTypedDataValueAck', { value: 'ab'.repeat(20) }]
]

/** What the device answers with. */
const RECEIVED_MESSAGES: [string, Record<string, unknown>][] = [
  [
    'Features',
    {
      vendor: 'trezor.io',
      major_version: 2,
      minor_version: 13,
      patch_version: 0,
      passphrase_protection: true,
      capabilities: ['Capability_Ethereum', 'Capability_Bitcoin'],
      internal_model: 'T3T2',
      unlocked: true,
      session_id: 'aa'.repeat(32)
    }
  ],
  [
    'EthereumPublicKey',
    {
      node: {
        depth: 4,
        fingerprint: 123456,
        child_num: HARDENED,
        chain_code: '11'.repeat(32),
        public_key: `02${'22'.repeat(32)}`
      },
      xpub: 'xpub6Abc'
    }
  ],
  ['EthereumAddress', { address: ADDRESS }],
  ['EthereumTxRequest', { data_length: 1024 }],
  [
    'EthereumTxRequest',
    { signature_v: 1, signature_r: 'aa'.repeat(32), signature_s: 'bb'.repeat(32) }
  ],
  ['EthereumMessageSignature', { signature: 'cc'.repeat(65), address: ADDRESS }],
  ['EthereumTypedDataStructRequest', { name: 'EIP712Domain' }],
  ['EthereumTypedDataValueRequest', { member_path: [1, 3, 0] }],
  ['EthereumTypedDataSignature', { signature: 'dd'.repeat(65), address: ADDRESS }],
  ['ButtonRequest', { code: 'ButtonRequest_SignTx', pages: 3, name: 'confirm' }],
  ['Failure', { code: 'Failure_ActionCancelled', message: 'Cancelled' }],
  ['Success', { message: '' }],
  [
    'ThpDeviceProperties',
    {
      internal_model: 'T3T2',
      model_variant: 0,
      protocol_version_major: 2,
      protocol_version_minor: 1,
      pairing_methods: ['CodeEntry', 'SkipPairing']
    }
  ],
  ['ThpCodeEntryCommitment', { commitment: 'ab'.repeat(32) }],
  ['ThpCodeEntryCpaceTrezor', { cpace_trezor_public_key: 'cd'.repeat(32) }],
  ['ThpCodeEntrySecret', { secret: 'ef'.repeat(32) }],
  [
    'ThpCredentialResponse',
    { trezor_static_public_key: 'ab'.repeat(32), credential: 'cd'.repeat(40) }
  ],
  ['ThpEndResponse', {}]
]

describe('TrezorProtobufCodec', () => {
  test.each(SENT_MESSAGES)('encodes %s exactly like @trezor/protobuf', (name, data) => {
    const expected = encodeMessage(reference, name, data)
    const actual = codec.encodeMessage(name, data)

    expect(actual.messageType).toBe(expected.messageType)
    expect(actual.message.toString('hex')).toBe(expected.message.toString('hex'))
  })

  test.each(RECEIVED_MESSAGES)('decodes %s exactly like @trezor/protobuf', (name, data) => {
    const { messageType, message } = encodeMessage(reference, name, data)
    const typeOrName = typeof messageType === 'number' ? messageType : name

    expect(codec.decodeMessage(typeOrName, message)).toEqual(
      decodeMessage(reference, typeOrName, message)
    )
  })

  test('skips fields it has no definition for', () => {
    const { message } = encodeMessage(reference, 'EthereumAddress', { address: ADDRESS })
    // Field 15 (a varint) isn't in EthereumAddress, as a newer firmware could add one
    const withUnknownField = Buffer.concat([Buffer.from([0x78, 0x2a]), message])

    expect(codec.decodeMessage('EthereumAddress', withUnknownField).message.address).toBe(ADDRESS)
  })
})
