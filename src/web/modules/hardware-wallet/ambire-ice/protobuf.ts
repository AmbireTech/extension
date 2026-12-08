import * as ethereumEip712Messages from '@trezor/protobuf/lib/definitions/messages-ethereum-eip712_pb.js'
import * as ethereumMessages from '@trezor/protobuf/lib/definitions/messages-ethereum_pb.js'
import * as commonMessages from '@trezor/protobuf/lib/definitions/messages-common_pb.js'
import * as managementMessages from '@trezor/protobuf/lib/definitions/messages-management_pb.js'
import * as thpMessages from '@trezor/protobuf/lib/definitions/messages-thp_pb.js'
import * as messageTypes from '@trezor/protobuf/lib/definitions/messages_pb.js'
import * as messageOptions from '@trezor/protobuf/lib/definitions/options_pb.js'
import { ProtobufManager } from '@trezor/protobuf/lib/manager.js'

type Descriptors = Extract<
  Parameters<ReturnType<typeof ProtobufManager>['load']>[0],
  object[]
>[number]
type Descriptor = Descriptors[string]

const isDescriptor = (value: unknown): value is Descriptor =>
  typeof value === 'object' && value !== null && 'kind' in value

/** The descriptors a generated `_pb` module exports, without the plain enums it also exports */
const getDescriptors = (module: Record<string, unknown>): Descriptors =>
  Object.fromEntries(
    Object.entries(module).filter((entry): entry is [string, Descriptor] => isDescriptor(entry[1]))
  )

/**
 * Encodes and decodes the protobuf messages of Trezor's firmware API, the same way Trezor's
 * own packages do (field names as in the .proto files, `bytes` as hex). It loads only the
 * messages the Ambire Ice is used for, not the ones of every coin Trezor supports.
 * The firmware of the Ambire Ice uses Trezor's message definitions unchanged.
 */
export const createAmbireIceProtobuf = () => {
  const protobuf = ProtobufManager()
  protobuf.load(
    [
      // The message ids (`MessageType`) and the `wire_type` option some THP messages override them with
      messageTypes,
      messageOptions,
      commonMessages,
      managementMessages,
      ethereumMessages,
      ethereumEip712Messages,
      thpMessages
    ].map(getDescriptors)
  )

  return protobuf
}
