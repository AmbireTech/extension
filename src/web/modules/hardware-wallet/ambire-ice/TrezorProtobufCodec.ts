/**
 * A protobuf message definition in the JSON form `@trezor/protobuf/messages.json` and
 * `thp.getProtobufDefinitions()` use (protobufjs' JSON descriptors).
 */
type FieldDefinition = {
  rule?: 'required' | 'optional' | 'repeated'
  type: string
  id: number
  options?: { packed?: boolean; default?: unknown }
}

type TypeDefinition = {
  fields?: Record<string, FieldDefinition>
  values?: Record<string, number>
  nested?: Record<string, TypeDefinition>
  options?: Record<string, unknown>
}

type DefinitionsRoot = { nested?: Record<string, TypeDefinition> } | Record<string, TypeDefinition>

const WIRE_VARINT = 0
const WIRE_FIXED64 = 1
const WIRE_LENGTH_DELIMITED = 2
const WIRE_FIXED32 = 5

const VARINT_TYPES = new Set(['uint32', 'uint64', 'int32', 'int64', 'bool'])
const ZIGZAG_TYPES = new Set(['sint32', 'sint64'])
const LONG_TYPES = new Set(['uint64', 'int64', 'sint64'])

const encodeVarint = (value: bigint, out: number[]) => {
  // Negative int32/int64 values are encoded as their 64-bit two's complement
  let remaining = BigInt.asUintN(64, value)
  while (remaining > 0x7fn) {
    out.push(Number((remaining & 0x7fn) | 0x80n))
    remaining >>= 7n
  }
  out.push(Number(remaining))
}

const encodeLengthDelimited = (bytes: Uint8Array, out: number[]) => {
  encodeVarint(BigInt(bytes.length), out)
  for (let i = 0; i < bytes.length; i++) out.push(bytes[i]!)
}

class Reader {
  #bytes: Uint8Array

  position = 0

  constructor(bytes: Uint8Array) {
    this.#bytes = bytes
  }

  get isDone() {
    return this.position >= this.#bytes.length
  }

  varint() {
    let result = 0n
    let shift = 0n
    for (;;) {
      if (this.position >= this.#bytes.length) throw new Error('protobuf: truncated varint')
      const byte = this.#bytes[this.position++]!
      result |= BigInt(byte & 0x7f) << shift
      if (!(byte & 0x80)) return result
      shift += 7n
      if (shift > 63n) throw new Error('protobuf: varint too long')
    }
  }

  bytes(length: number) {
    if (this.position + length > this.#bytes.length) throw new Error('protobuf: truncated field')
    const slice = this.#bytes.subarray(this.position, this.position + length)
    this.position += length
    return slice
  }

  skip(wireType: number) {
    if (wireType === WIRE_VARINT) this.varint()
    else if (wireType === WIRE_FIXED64) this.bytes(8)
    else if (wireType === WIRE_LENGTH_DELIMITED) this.bytes(Number(this.varint()))
    else if (wireType === WIRE_FIXED32) this.bytes(4)
    else throw new Error(`protobuf: unsupported wire type ${wireType}`)
  }
}

const toBigInt = (value: unknown) => {
  if (typeof value === 'bigint') return value
  if (typeof value === 'number' || typeof value === 'string') return BigInt(value)
  if (typeof value === 'boolean') return value ? 1n : 0n

  throw new Error(`protobuf: expected a number, got ${typeof value}`)
}

const toBytes = (value: unknown): Uint8Array => {
  if (typeof value === 'string') return Buffer.from(value, 'hex')
  if (value instanceof Uint8Array) return value
  if (value instanceof ArrayBuffer) return new Uint8Array(value)

  throw new Error(`protobuf: expected bytes, got ${typeof value}`)
}

const fromLong = (value: bigint, type: string) => {
  const signed = type === 'uint64' ? value : BigInt.asIntN(64, value)
  const asNumber = Number(signed)
  // Like @trezor/protobuf: a number when it fits, a string otherwise
  return Number.isSafeInteger(asNumber) ? asNumber : signed.toString()
}

/**
 * Encodes and decodes Trezor's protobuf messages from their JSON definitions, by walking the
 * definitions instead of generating code. `@trezor/protobuf` (protobufjs) compiles each message
 * into a function with `new Function`, which the extension's Content Security Policy forbids
 * (`script-src 'self'`, no `unsafe-eval`).
 *
 * Mirrors `@trezor/protobuf`'s conventions, so the THP code and the firmware API work the same:
 * bytes go in as hex strings (or buffers) and come out as hex strings, enums go in as names or
 * numbers and come out as names, 64-bit numbers come out as numbers when safe (strings
 * otherwise), and missing optional fields come out as `null`.
 */
class TrezorProtobufCodec {
  #typesByName = new Map<string, TypeDefinition>()

  #parentByType = new Map<TypeDefinition, TypeDefinition | null>()

  #messageTypeIdByName = new Map<string, number>()

  #messageNameByTypeId = new Map<number, string>()

  constructor(definitionSets: DefinitionsRoot[]) {
    definitionSets.forEach((definitions) => {
      const nested = ('nested' in definitions ? definitions.nested : definitions) as Record<
        string,
        TypeDefinition
      >
      this.#register(nested, null)
    })
  }

  #register(nested: Record<string, TypeDefinition> | undefined, parent: TypeDefinition | null) {
    if (!nested) return

    Object.entries(nested).forEach(([name, definition]) => {
      this.#parentByType.set(definition, parent)
      if (definition.fields || definition.values) {
        // The first definition of a name wins for lookups from outside its scope
        if (!this.#typesByName.has(name)) this.#typesByName.set(name, definition)
      }
      if (name === 'MessageType' && definition.values) {
        Object.entries(definition.values).forEach(([messageName, id]) => {
          this.#messageTypeIdByName.set(messageName, id)
          if (!this.#messageNameByTypeId.has(id)) this.#messageNameByTypeId.set(id, messageName)
        })
      }
      this.#register(definition.nested, definition)
    })
  }

  /** Resolves a type referenced from `scope` the way protobuf does: innermost scope first. */
  #resolve(typeName: string, scope: TypeDefinition | null): TypeDefinition {
    const segments = typeName.split('.').filter(Boolean)
    const simpleName = segments[segments.length - 1]!

    let current = scope
    while (current) {
      const candidate = current.nested?.[simpleName]
      if (candidate) return candidate
      current = this.#parentByType.get(current) ?? null
    }

    const global = this.#typesByName.get(simpleName)
    if (!global) throw new Error(`protobuf: unknown type ${typeName}`)

    return global
  }

  #getMessage(name: string) {
    const definition = this.#typesByName.get(name)
    if (!definition?.fields) throw new Error(`protobuf: unknown message ${name}`)

    return definition
  }

  encodeMessage(name: string, data: Record<string, unknown>) {
    const definition = this.#getMessage(name)
    // Messages without a wire id (e.g. the THP handshake payload) are known by their name
    const messageType =
      this.#messageTypeIdByName.get(name) ??
      (definition.options?.['(wire_type)'] as number | undefined) ??
      name

    return { messageType, message: Buffer.from(this.#encode(definition, data)) }
  }

  decodeMessage(messageTypeOrName: number | string, data: Uint8Array) {
    const name =
      typeof messageTypeOrName === 'string'
        ? messageTypeOrName
        : this.#messageNameByTypeId.get(messageTypeOrName)
    if (!name) throw new Error(`protobuf: unknown message type ${messageTypeOrName}`)

    return { type: name, message: this.#decode(this.#getMessage(name), data) }
  }

  #encode(definition: TypeDefinition, data: Record<string, unknown>): Uint8Array {
    const out: number[] = []

    Object.entries(definition.fields!).forEach(([fieldName, field]) => {
      const value = data?.[fieldName]
      if (value === undefined || value === null) return

      if (field.rule === 'repeated') {
        const values = value as unknown[]
        if (field.options?.packed === true && this.#isVarintField(field, definition)) {
          const packed: number[] = []
          values.forEach((item) => encodeVarint(this.#toVarint(field, definition, item), packed))
          encodeVarint(BigInt((field.id << 3) | WIRE_LENGTH_DELIMITED), out)
          encodeLengthDelimited(Uint8Array.from(packed), out)
          return
        }
        values.forEach((item) => this.#encodeField(field, definition, item, out))
        return
      }

      this.#encodeField(field, definition, value, out)
    })

    return Uint8Array.from(out)
  }

  #isVarintField(field: FieldDefinition, scope: TypeDefinition) {
    if (VARINT_TYPES.has(field.type) || ZIGZAG_TYPES.has(field.type)) return true
    if (field.type === 'string' || field.type === 'bytes') return false

    return !!this.#resolve(field.type, scope).values
  }

  #toVarint(field: FieldDefinition, scope: TypeDefinition, value: unknown) {
    if (ZIGZAG_TYPES.has(field.type)) {
      const number = toBigInt(value)
      return number >= 0n ? number << 1n : (-number << 1n) - 1n
    }
    if (VARINT_TYPES.has(field.type)) return toBigInt(value)

    // An enum, by name or number
    const enumDefinition = this.#resolve(field.type, scope)
    if (typeof value === 'string') {
      const id = enumDefinition.values![value]
      if (id === undefined) throw new Error(`protobuf: unknown value ${value} of ${field.type}`)
      return BigInt(id)
    }

    return toBigInt(value)
  }

  #encodeField(field: FieldDefinition, scope: TypeDefinition, value: unknown, out: number[]) {
    if (field.type === 'string') {
      encodeVarint(BigInt((field.id << 3) | WIRE_LENGTH_DELIMITED), out)
      // Like @trezor/protobuf, typographic apostrophes become plain ones
      const text = String(value).replaceAll('’', "'").replaceAll('‘', "'")
      encodeLengthDelimited(new TextEncoder().encode(text), out)
      return
    }
    if (field.type === 'bytes') {
      encodeVarint(BigInt((field.id << 3) | WIRE_LENGTH_DELIMITED), out)
      encodeLengthDelimited(toBytes(value), out)
      return
    }
    if (this.#isVarintField(field, scope)) {
      encodeVarint(BigInt((field.id << 3) | WIRE_VARINT), out)
      encodeVarint(this.#toVarint(field, scope, value), out)
      return
    }

    const fieldDefinition = this.#resolve(field.type, scope)
    if (!fieldDefinition.fields) throw new Error(`protobuf: unsupported field type ${field.type}`)
    encodeVarint(BigInt((field.id << 3) | WIRE_LENGTH_DELIMITED), out)
    encodeLengthDelimited(this.#encode(fieldDefinition, value as Record<string, unknown>), out)
  }

  #decode(definition: TypeDefinition, data: Uint8Array): Record<string, unknown> {
    const fieldsById = new Map<number, [string, FieldDefinition]>()
    const result: Record<string, unknown> = {}
    Object.entries(definition.fields!).forEach(([fieldName, field]) => {
      fieldsById.set(field.id, [fieldName, field])
      result[fieldName] = this.#getMissingValue(field, definition)
    })

    const reader = new Reader(data)
    while (!reader.isDone) {
      const key = Number(reader.varint())
      const fieldId = key >>> 3
      const wireType = key & 0x7
      const entry = fieldsById.get(fieldId)
      if (!entry) {
        reader.skip(wireType)
        continue
      }

      const [fieldName, field] = entry
      const isPackedRepeated =
        field.rule === 'repeated' &&
        wireType === WIRE_LENGTH_DELIMITED &&
        this.#isVarintField(field, definition)
      if (isPackedRepeated) {
        const packedReader = new Reader(reader.bytes(Number(reader.varint())))
        while (!packedReader.isDone) {
          ;(result[fieldName] as unknown[]).push(
            this.#fromVarint(field, definition, packedReader.varint())
          )
        }
        continue
      }

      const value = this.#decodeField(field, definition, wireType, reader)
      if (field.rule === 'repeated') (result[fieldName] as unknown[]).push(value)
      else result[fieldName] = value
    }

    return result
  }

  /** What @trezor/protobuf gives for a field the message doesn't have. */
  #getMissingValue(field: FieldDefinition, scope: TypeDefinition) {
    if (field.rule === 'repeated') return []
    if (field.type === 'string' || field.type === 'bytes') return null
    if (VARINT_TYPES.has(field.type) || ZIGZAG_TYPES.has(field.type)) return null

    // An enum has no name for a missing value, a message comes out with its fields missing
    return this.#resolve(field.type, scope).values ? undefined : {}
  }

  #fromVarint(field: FieldDefinition, scope: TypeDefinition, raw: bigint) {
    if (field.type === 'bool') return raw !== 0n
    if (ZIGZAG_TYPES.has(field.type)) {
      const value = raw & 1n ? -((raw + 1n) >> 1n) : raw >> 1n
      return field.type === 'sint64' ? fromLong(value, field.type) : Number(value)
    }
    if (LONG_TYPES.has(field.type)) return fromLong(raw, field.type)
    if (VARINT_TYPES.has(field.type)) {
      return field.type === 'int32' ? Number(BigInt.asIntN(32, raw)) : Number(raw)
    }

    // An enum: its name, like @trezor/protobuf
    const id = Number(raw)
    const enumValues = this.#resolve(field.type, scope).values!
    return Object.keys(enumValues).find((name) => enumValues[name] === id)
  }

  #decodeField(field: FieldDefinition, scope: TypeDefinition, wireType: number, reader: Reader) {
    if (wireType === WIRE_VARINT) return this.#fromVarint(field, scope, reader.varint())
    if (wireType !== WIRE_LENGTH_DELIMITED) {
      throw new Error(`protobuf: unsupported wire type ${wireType} for ${field.type}`)
    }

    const bytes = reader.bytes(Number(reader.varint()))
    if (field.type === 'bytes') return Buffer.from(bytes).toString('hex')
    if (field.type === 'string') return new TextDecoder().decode(bytes)

    const fieldDefinition = this.#resolve(field.type, scope)
    if (!fieldDefinition.fields) throw new Error(`protobuf: unsupported field type ${field.type}`)

    return this.#decode(fieldDefinition, bytes)
  }
}

export default TrezorProtobufCodec
