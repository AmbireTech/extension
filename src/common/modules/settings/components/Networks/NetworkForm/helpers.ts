import { Network } from '@ambire-common/interfaces/network'
import { isValidURL } from '@ambire-common/services/validations'
import { fetchRpcChainId, getRpcProvider } from '@ambire-common/services/provider'

export const DISABLED_BUNDLER_DEFAULT = 'Using Pimlico'

/**
 * Optional fields when adding a custom network. Every other field is required.
 */
const ADD_NETWORK_OPTIONAL_FIELDS = [
  // `rpcUrl` is the input for typing a URL to add, not the network's RPC value.
  // It clears once the URL moves into the RPC list, so empty is its normal state.
  // The actual "at least one RPC URL" rule is enforced via `selectedRpcUrl`.
  'rpcUrl',
  'coingeckoPlatformId',
  'coingeckoNativeAssetId',
  'customBundlerUrl',
  'isColibriEnabled',
  'explorerUrl'
]

/**
 * Returns the names of the required network-form fields that are still empty.
 * Editing a network has no required fields, so the result is then always empty.
 */
const getEmptyRequiredNetworkFields = (
  formFields: Record<string, any>,
  isAddingCustomNetwork: boolean
): string[] => {
  if (!isAddingCustomNetwork) return []

  return Object.keys(formFields).filter(
    (key) => !ADD_NETWORK_OPTIONAL_FIELDS.includes(key) && !formFields[key].length
  )
}

const FIELD_REQUIRED_ERROR = 'Field is required'
/** Shown on the RPC URL input. The input's Add button stays enabled while it is shown. */
const NO_RPC_URL_ERROR = 'At least one RPC URL should be added'

/** The validated fields, in the order they appear on screen. */
const VALIDATED_NETWORK_FORM_FIELDS = [
  'name',
  'nativeAssetSymbol',
  'nativeAssetName',
  'rpcUrl',
  'chainId',
  'explorerUrl'
] as const

type NetworkFormValidationContext = {
  isAddingCustomNetwork: boolean
  networks: Network[]
}

const getExplorerUrlError = (explorerUrl: string) => {
  try {
    if (new URL(explorerUrl).protocol !== 'https:') return 'URL must start with https://'
  } catch {
    return 'Invalid URL'
  }

  return undefined
}

/**
 * Returns the error for a field value the user typed, or undefined when the value is fine.
 * An empty value is never an error here. Required fields are checked on submit instead.
 */
const getNetworkFieldError = (
  fieldName: string,
  value: unknown,
  { isAddingCustomNetwork, networks }: NetworkFormValidationContext
): string | undefined => {
  if (value === undefined || value === '') return undefined

  if (
    fieldName === 'name' &&
    isAddingCustomNetwork &&
    networks.some((n) => n.name.toLowerCase() === String(value).toLowerCase())
  )
    return `Network with name: ${value} already added`

  if (
    fieldName === 'chainId' &&
    isAddingCustomNetwork &&
    networks.some((n) => Number(n.chainId) === Number(value))
  )
    return `Network with chainID: ${value} already added`

  if (fieldName === 'explorerUrl') return getExplorerUrlError(String(value))

  return undefined
}

/**
 * Returns every error that blocks the submit, in on-screen order, including empty
 * required fields and a missing RPC URL. An empty array means the form can be submitted.
 */
const getNetworkFormErrors = (
  formFields: Record<string, any>,
  rpcUrlsCount: number,
  context: NetworkFormValidationContext
) => {
  const emptyRequiredFields = getEmptyRequiredNetworkFields(
    formFields,
    context.isAddingCustomNetwork
  )
  const getSubmitError = (fieldName: string) => {
    // `rpcUrl` is only the input for the next URL, the list of added URLs is what counts
    if (fieldName === 'rpcUrl') return rpcUrlsCount ? undefined : NO_RPC_URL_ERROR
    if (emptyRequiredFields.includes(fieldName)) return FIELD_REQUIRED_ERROR

    return getNetworkFieldError(fieldName, formFields[fieldName], context)
  }

  return VALIDATED_NETWORK_FORM_FIELDS.flatMap((fieldName) => {
    const message = getSubmitError(fieldName)

    return message ? [{ fieldName, message }] : []
  })
}

const handleErrors = (error: any) => {
  if (typeof error === 'boolean') return error
  if (typeof error?.message === 'string') return error?.message
  if (!error) return false
}

const getAreDefaultsChanged = (values: any, selectedNetwork?: Network) => {
  if (!selectedNetwork) return false
  delete values.rpcUrl
  // TODO: remove these 2
  delete values.platformId
  delete values.nativeAssetId

  return Object.keys(values).some((key) => {
    if (key === 'chainId') {
      return values[key] !== Number(selectedNetwork[key])
    }
    if (key === 'rpcUrls') {
      return (
        values[key].some((u: string) => !(selectedNetwork.rpcUrls || []).includes(u)) ||
        values[key].length !== (selectedNetwork.rpcUrls || []).length ||
        !values[key].length
      )
    }
    if (key === 'customBundlerUrl' || key === 'explorerUrl') {
      return values[key] !== (selectedNetwork[key] || '')
    }
    if (key === 'isColibriEnabled') {
      return values[key] !== !!selectedNetwork[key]
    }

    return key in selectedNetwork && values[key] !== selectedNetwork[key as keyof Network]
  })
}

export {
  getAreDefaultsChanged,
  getNetworkFieldError,
  getNetworkFormErrors,
  handleErrors,
  NO_RPC_URL_ERROR
}

/**
 * Reads the chain id the RPC endpoint reports. Throws when the endpoint is unreachable
 * or is not a JSON-RPC node.
 */
export const getRpcChainId = async (rpcUrl: string, expectedChainId?: string | number) => {
  // no need to call the global provider from ambire-common
  const rpc = getRpcProvider([rpcUrl], expectedChainId ? Number(expectedChainId) : undefined)

  try {
    // Asked explicitly: with an expected chain id the provider takes it for granted and never
    // asks the RPC, so an RPC of another chain would pass
    return await fetchRpcChainId(rpc)
  } finally {
    rpc.destroy()
  }
}

/** Why an RPC address can't be added, before asking the RPC anything */
export type RpcUrlFormatError = 'missingProtocol' | 'invalid' | 'alreadyAdded'

/** Checks the form of an RPC address the user typed, and that it isn't added already */
export const getRpcUrlFormatError = (
  rpcUrl: string,
  rpcUrls: string[]
): RpcUrlFormatError | null => {
  if (!rpcUrl.startsWith('http')) return 'missingProtocol'
  if (!isValidURL(rpcUrl)) return 'invalid'
  if (rpcUrls.includes(rpcUrl)) return 'alreadyAdded'

  return null
}
