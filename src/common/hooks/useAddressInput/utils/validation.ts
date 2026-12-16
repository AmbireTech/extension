import { getAddress } from 'ethers'

import { ResolveDomainFailure } from '@ambire-common/interfaces/domains'
import { isValidAddress } from '@ambire-common/services/address'
import {
  getNameService,
  NAME_SERVICE_LABELS,
  NameServiceId
} from '@ambire-common/services/nameResolvers'
import { Validation } from '@ambire-common/services/validations'

type AddressInputValidation = {
  address: string
  isRecipientDomainResolving: boolean
  resolvedAddressType: NameServiceId | null
  isDomainVerifiedByColibri?: boolean
  /** Why the last resolution of the name failed. Null when it didn't */
  resolveError: ResolveDomainFailure | null
  overwriteValidation?: Validation | null
  /** Labels of the name services the user has not turned off */
  enabledNameServiceLabels: string[]
  /** The service of the entered name, when the user turned it off */
  turnedOffNameServiceId?: NameServiceId | null
}

/**
 * Mixes basic address/ens validation with an optional overwrite validation.
 * - basic validation - is the address valid? Is ENS resolving?
 * - overwrite validation - custom situation based validation - e.g. the address is already in the address book
 *
 * Rules:
 * Allow overwrites only if the basic validation passes (success).
 * The overwrite validation can be of any severity.
 */
const getAddressInputValidation = ({
  address,
  isRecipientDomainResolving,
  resolvedAddressType,
  resolveError,
  isDomainVerifiedByColibri,
  overwriteValidation,
  enabledNameServiceLabels,
  turnedOffNameServiceId
}: AddressInputValidation): Validation => {
  if (!address) {
    return {
      message: '',
      severity: 'error'
    }
  }

  if (turnedOffNameServiceId) {
    return {
      message: `${NAME_SERVICE_LABELS[turnedOffNameServiceId]} names are turned off`,
      severity: 'error',
      id: 'name_service_turned_off'
    }
  }

  // Domain resolution is of highest priority
  if (isRecipientDomainResolving) {
    return {
      message: 'Resolving domain...',
      severity: 'info',
      id: 'resolving_domain'
    }
  }

  if (resolveError) {
    const serviceLabel = NAME_SERVICE_LABELS[getNameService(address)?.id ?? 'ens']

    return {
      message:
        resolveError.message ||
        `Failed to resolve ${serviceLabel} domain. Please try again later or enter a hex address.`,
      severity: 'error',
      id: resolveError.id
    }
  }

  let successValidation: Validation | null = null

  if (address && isValidAddress(address)) {
    try {
      getAddress(address)

      successValidation = {
        message: 'Valid address',
        severity: 'success'
      }
    } catch {
      return {
        message: 'Invalid checksum. Verify the address and try again.',
        severity: 'error'
      }
    }
  }

  // ENS/Namoshi that looks like an address
  if (
    resolvedAddressType &&
    address.indexOf('.') !== -1 &&
    isValidAddress(address.split('.')[0] || '')
  ) {
    return {
      message: `This ${NAME_SERVICE_LABELS[resolvedAddressType]} name may not point to the address you expect. Double-check before sending.`,
      severity: 'warning'
    }
  }

  if (resolvedAddressType) {
    successValidation = {
      message: `Valid ${NAME_SERVICE_LABELS[resolvedAddressType]} domain${isDomainVerifiedByColibri ? ' (verified by Colibri)' : ''}`,
      severity: 'success'
    }
  } else if (address && !isValidAddress(address)) {
    return {
      message: enabledNameServiceLabels.length
        ? `Please enter a valid address or ${enabledNameServiceLabels.join('/')} domain`
        : 'Please enter a valid address',
      severity: 'error'
    }
  }

  return (
    // The validation has passed at this point so we allow overwrites
    overwriteValidation ||
    successValidation || {
      message: '',
      severity: 'error'
    }
  )
}

export default getAddressInputValidation
