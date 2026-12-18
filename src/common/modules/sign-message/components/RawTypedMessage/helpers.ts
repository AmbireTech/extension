const ADDRESS_PREFIX = '0x'
const ADDRESS_LENGTH = 42
const HEX_DIGITS = '0123456789abcdefABCDEF'

export type RawMessagePart = {
  text: string
  /** Where the part starts in the whole text */
  offset: number
  isFlagged: boolean
}

/**
 * Splits a text so that each flagged address in it, in any casing, is a part of its own. Joined
 * together, the parts always give the same text. `flaggedAddresses` must be in lower case.
 */
export const splitByFlaggedAddresses = (
  text: string,
  flaggedAddresses: string[]
): RawMessagePart[] => {
  const parts: RawMessagePart[] = []
  let partStart = 0
  let addressStart = text.indexOf(ADDRESS_PREFIX)

  while (addressStart !== -1) {
    const addressEnd = addressStart + ADDRESS_LENGTH
    const address = text.slice(addressStart, addressEnd)
    // A longer hex value, like a hash, can start with the same digits as an address
    const isPartOfLongerHex = HEX_DIGITS.includes(text.charAt(addressEnd))

    if (!isPartOfLongerHex && flaggedAddresses.includes(address.toLowerCase())) {
      if (addressStart > partStart)
        parts.push({
          text: text.slice(partStart, addressStart),
          offset: partStart,
          isFlagged: false
        })
      parts.push({ text: address, offset: addressStart, isFlagged: true })
      partStart = addressEnd
    }

    addressStart = text.indexOf(
      ADDRESS_PREFIX,
      Math.max(partStart, addressStart + ADDRESS_PREFIX.length)
    )
  }

  if (partStart < text.length)
    parts.push({ text: text.slice(partStart), offset: partStart, isFlagged: false })

  return parts
}
