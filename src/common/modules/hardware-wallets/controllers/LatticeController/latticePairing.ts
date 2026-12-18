import { withTimeout } from '@ambire-common/utils/with-timeout'
import { isMobile } from '@common/config/env'

/**
 * The name Ambire pairs with (6-23 characters). The browser extension keeps the name the Lattice
 * Connector paired with, so existing pairings keep working. The mobile app pairs on its own, so
 * the Lattice1 lists it as a separate app in its Permissions.
 */
export const LATTICE_APP_NAME = isMobile ? 'Ambire Wallet (mobile)' : 'Ambire Wallet (browser)'

/** The GridPlus relay that forwards requests to the Lattice1, unless the user sets their own */
export const LATTICE_BASE_URL = 'https://signing.gridpl.us'

/**
 * What a relay address can start with. The mobile app takes only https, as Android release
 * builds block plain http and iOS allows it only for some local addresses.
 */
const RELAY_URL_PROTOCOLS: readonly string[] = isMobile ? ['https:'] : ['https:', 'http:']

/**
 * The relay address the user typed (e.g. of their own lattice-connect-v2), as the SDK expects
 * it: an address with one of `RELAY_URL_PROTOCOLS` and without a trailing slash, as the SDK
 * adds `/<device ID>`. `LATTICE_BASE_URL` when nothing was typed, null when the input isn't
 * such an address.
 */
export const normalizeRelayUrl = (input: string): string | null => {
  const trimmedInput = input.trim()
  if (!trimmedInput) return LATTICE_BASE_URL

  let url: URL
  try {
    url = new URL(trimmedInput)
  } catch {
    return null
  }
  if (!RELAY_URL_PROTOCOLS.includes(url.protocol)) return null
  // Only an address: the SDK appends the device ID, which would end up in a query or fragment
  if (url.username || url.password || url.search || url.hash) return null

  let relayUrl = `${url.origin}${url.pathname}`
  while (relayUrl.endsWith('/')) relayUrl = relayUrl.slice(0, -1)
  return relayUrl
}

/** How many characters the pairing code shown on the Lattice1 has (letters A-Z and digits) */
export const PAIRING_CODE_LENGTH = 8

/** How long the Lattice1 shows a pairing code before it expires and closes the code screen */
export const PAIRING_CODE_LIFETIME_MS = 60_000

/**
 * How long Ambire waits for the Lattice1 to answer a connect or pair request. The SDK's own
 * timeout is a fixed 60s (gridplus-sdk 4.0.0 ignores `client.timeout`), too long to tell the
 * user that the device can't be reached.
 */
export const LATTICE_REQUEST_TIMEOUT_MS = 20_000

/**
 * The `dispatchAndWait` timeout for the pairing methods of `LatticeController`. Longer than
 * `LATTICE_REQUEST_TIMEOUT_MS`, so the UI gets the controller's error, not its own timeout.
 */
export const LATTICE_REPLY_TIMEOUT_MS = 30_000

/** Response codes of the Lattice1 that Ambire explains to the user (see gridplus-sdk `LatticeResponseCode`) */
export const LATTICE_RESPONSE_CODE = {
  deviceBusy: 130,
  pairFailed: 133,
  pairDisabled: 134,
  gceTimeout: 137,
  deviceLocked: 139
} as const

export const LATTICE_ERROR_MESSAGES = {
  unreachable:
    "Can't reach your Lattice1. Check that it's on and connected to Wi-Fi, and that the device ID is correct.",
  /**
   * Error 139, which the Lattice1 gives when it is locked and has to show something (a pairing
   * code), or when it already shows a pairing code. Locked, it still answers a paired app.
   */
  locked:
    'Your Lattice1 is locked or showing another screen. Unlock it or go back to its home screen, then try again.',
  busy: 'Your Lattice1 is busy. Finish or cancel what is on its screen and try again.',
  pairingDisabled:
    'Your Lattice1 is not accepting new connections right now. Check its settings and try again.',
  /** A code typed with the device ID and password. The Lattice1 gives the same error for all these causes */
  pairingFailed: `That code didn't work. It may have been mistyped or expired, so get a new code and try again. If it still fails, your Lattice1 may already be connected to Ambire with a different password: use that password, or remove '${LATTICE_APP_NAME}' from Permissions on your Lattice1.`,
  /** A code typed to reconnect the saved Lattice1, which has no password to get wrong */
  reconnectPairingFailed:
    "That code didn't work. It may have been mistyped or expired, so get a new code and try again.",
  /** gridplus-sdk gave up on a request, e.g. while signing, see `isLatticeRequestFailure` */
  noAnswer:
    "Your Lattice1 didn't answer. Check that it's on, connected to Wi-Fi and showing its home screen, then try again.",
  /** The relay address can't be used, see `normalizeRelayUrl` */
  invalidRelayUrl: isMobile
    ? 'Enter a relay address that starts with https://, or leave it empty to use the GridPlus relay.'
    : 'Enter a relay address that starts with https:// or http://, or leave it empty to use the GridPlus relay.',
  unknown: 'Could not connect to your Lattice1. Please try again or contact Ambire support.'
} as const

const TIMEOUT_MESSAGE = 'LatticeController: the Lattice1 did not answer in time'

/** The Lattice1 didn't answer within `LATTICE_REQUEST_TIMEOUT_MS` */
export class LatticeTimeoutError extends Error {}

/**
 * Sends a request to the Lattice1 with Ambire's timeout. The SDK keeps waiting for the request
 * in the background, so callers must ignore its late effects (see `LatticeController`).
 */
export const callLattice = async <T>(request: () => Promise<T>): Promise<T> => {
  try {
    return await withTimeout(request, {
      timeoutMs: LATTICE_REQUEST_TIMEOUT_MS,
      message: TIMEOUT_MESSAGE
    })
  } catch (error) {
    if (error instanceof Error && error.message === TIMEOUT_MESSAGE) throw new LatticeTimeoutError()
    throw error
  }
}

/** The start of the error gridplus-sdk throws when a request gets no answer within its 60s */
const REQUEST_FAILED_MESSAGE_START = 'Failed to make request to device'

/** Whether gridplus-sdk gave up on a request to the Lattice1, as it didn't answer */
export const isLatticeRequestFailure = (error: unknown) =>
  error instanceof Error && error.message.startsWith(REQUEST_FAILED_MESSAGE_START)

/** The response code of an error the Lattice1 answered with, or null for any other error */
export const getLatticeResponseCode = (error: unknown): number | null => {
  if (!error || typeof error !== 'object') return null

  const responseCode: unknown = Reflect.get(error, 'responseCode')
  return typeof responseCode === 'number' ? responseCode : null
}

/** Response codes of a Lattice1 that answered, but takes no requests until the user acts on it */
const UNAVAILABLE_RESPONSE_CODES: readonly number[] = [
  LATTICE_RESPONSE_CODE.deviceBusy,
  LATTICE_RESPONSE_CODE.gceTimeout,
  LATTICE_RESPONSE_CODE.deviceLocked
]

/**
 * Whether a request failed because the Lattice1 didn't answer or takes no requests right now
 * (e.g. it's off, offline or showing another screen), which the user can fix on the device
 */
export const isLatticeUnavailable = (error: unknown) => {
  if (error instanceof LatticeTimeoutError || isLatticeRequestFailure(error)) return true

  const responseCode = getLatticeResponseCode(error)
  return responseCode !== null && UNAVAILABLE_RESPONSE_CODES.includes(responseCode)
}

const MESSAGE_BY_RESPONSE_CODE: Record<number, string> = {
  [LATTICE_RESPONSE_CODE.deviceBusy]: LATTICE_ERROR_MESSAGES.busy,
  [LATTICE_RESPONSE_CODE.gceTimeout]: LATTICE_ERROR_MESSAGES.busy,
  [LATTICE_RESPONSE_CODE.pairFailed]: LATTICE_ERROR_MESSAGES.pairingFailed,
  [LATTICE_RESPONSE_CODE.pairDisabled]: LATTICE_ERROR_MESSAGES.pairingDisabled,
  [LATTICE_RESPONSE_CODE.deviceLocked]: LATTICE_ERROR_MESSAGES.locked
}

/** The relay address of a session when it's the user's own relay, null for the GridPlus relay */
export const getCustomRelayUrl = (relayUrl: string | null | undefined): string | null =>
  relayUrl && relayUrl !== LATTICE_BASE_URL ? relayUrl : null

/**
 * Added to the message for a Lattice1 that didn't answer through the user's own relay. Without
 * the relay's address, as error messages can reach crash reports and the address can identify
 * the user (e.g. their home IP). The signing window shows the address (see `customRelayUrl`).
 */
export const RELAY_HINT = "You connect through your own relay, so also check that it's running."

/**
 * A message for a Lattice1 that didn't answer. When the request went through the user's own
 * relay, it asks to check that relay too, as it may be what's down.
 */
export const withRelayHint = (message: string, relayUrl: string | null | undefined): string =>
  getCustomRelayUrl(relayUrl) ? `${message} ${RELAY_HINT}` : message

/**
 * What to tell the user about an error from a request to the Lattice1, sent through the relay at
 * `relayUrl`. `isExpected` is false for errors Ambire doesn't know, which should be reported.
 */
export const getLatticeErrorMessage = (
  error: unknown,
  relayUrl?: string | null
): { message: string; isExpected: boolean } => {
  if (error instanceof LatticeTimeoutError) {
    return {
      message: withRelayHint(LATTICE_ERROR_MESSAGES.unreachable, relayUrl),
      isExpected: true
    }
  }
  if (isLatticeRequestFailure(error)) {
    return { message: withRelayHint(LATTICE_ERROR_MESSAGES.noAnswer, relayUrl), isExpected: true }
  }

  const responseCode = getLatticeResponseCode(error)
  const message = responseCode === null ? undefined : MESSAGE_BY_RESPONSE_CODE[responseCode]
  if (message) return { message, isExpected: true }

  return { message: LATTICE_ERROR_MESSAGES.unknown, isExpected: false }
}

const isPairingCodeCharacter = (character: string) =>
  (character >= 'A' && character <= 'Z') || (character >= '0' && character <= '9')

/**
 * The pairing code as the Lattice1 expects it (uppercase, like the Lattice Connector sends it),
 * or null when the input can't be a pairing code.
 */
export const normalizePairingCode = (input: string): string | null => {
  const code = input.trim().toUpperCase()
  if (code.length !== PAIRING_CODE_LENGTH) return null
  if (!Array.from(code).every(isPairingCodeCharacter)) return null

  return code
}
