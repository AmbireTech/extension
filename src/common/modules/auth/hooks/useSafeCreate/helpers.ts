import { isAddress } from 'ethers'

import type { AddressState } from '@ambire-common/interfaces/domains'

// Apart from `useSafeCreate`, which needs the Safe API and contract code, so the owners edit
// screen, which the UI loads on start, can use them without loading that code too

/** The values of the Safe create form: one address field per owner */
export type SafeCreateFormValues = {
  owners: AddressState[]
}

/** The value of an owner field holding the given text, before any name in it is resolved */
export const getOwnerFieldValue = (fieldValue: string): AddressState => ({
  fieldValue,
  resolvedAddress: '',
  resolvedAddressType: null,
  isDomainResolving: false
})

/**
 * Returns the indexes of every owner field whose address is also entered in another field.
 * Addresses are compared case-insensitively. Empty fields and incomplete addresses are
 * never duplicates.
 */
export const getDuplicateOwnerIndexes = (ownerFieldAddresses: string[]) => {
  const normalizedAddresses = ownerFieldAddresses.map((address) =>
    isAddress(address) ? address.toLowerCase() : ''
  )

  return normalizedAddresses.reduce<number[]>((duplicateIndexes, address, index) => {
    if (!address) return duplicateIndexes

    const isEnteredInAnotherField = normalizedAddresses.some(
      (otherAddress, otherIndex) => otherIndex !== index && otherAddress === address
    )

    return isEnteredInAnotherField ? [...duplicateIndexes, index] : duplicateIndexes
  }, [])
}
