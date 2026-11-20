import crypto from 'crypto'

import { withTimeout } from '@ambire-common/utils/with-timeout'

/** The name Ambire pairs with. Kept for everyone, so existing pairings keep working (6-23 characters) */
export const LATTICE_APP_NAME = 'Ambire Wallet (browser)'

/** The GridPlus relay that forwards requests to the Lattice1 */
export const LATTICE_BASE_URL = 'https://signing.gridpl.us'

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
  locked: 'Your Lattice1 is locked. Unlock it and try again.',
  busy: 'Your Lattice1 is busy. Finish or cancel what is on its screen and try again.',
  pairingDisabled:
    'Your Lattice1 is not accepting new connections right now. Check its settings and try again.',
  /** A code typed with the device ID and password. The Lattice1 gives the same error for all these causes */
  pairingFailed:
    "That code didn't work. It may have been mistyped or expired, so get a new code and try again. If it still fails, your Lattice1 may already be connected to Ambire with a different password: use that password, or remove 'Ambire Wallet (browser)' from Permissions on your Lattice1.",
  /** A code typed to reconnect the saved Lattice1, which has no password to get wrong */
  reconnectPairingFailed:
    "That code didn't work. It may have been mistyped or expired, so get a new code and try again.",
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

/** The response code of an error the Lattice1 answered with, or null for any other error */
export const getLatticeResponseCode = (error: unknown): number | null => {
  if (!error || typeof error !== 'object') return null

  const responseCode: unknown = Reflect.get(error, 'responseCode')
  return typeof responseCode === 'number' ? responseCode : null
}

const MESSAGE_BY_RESPONSE_CODE: Record<number, string> = {
  [LATTICE_RESPONSE_CODE.deviceBusy]: LATTICE_ERROR_MESSAGES.busy,
  [LATTICE_RESPONSE_CODE.gceTimeout]: LATTICE_ERROR_MESSAGES.busy,
  [LATTICE_RESPONSE_CODE.pairFailed]: LATTICE_ERROR_MESSAGES.pairingFailed,
  [LATTICE_RESPONSE_CODE.pairDisabled]: LATTICE_ERROR_MESSAGES.pairingDisabled,
  [LATTICE_RESPONSE_CODE.deviceLocked]: LATTICE_ERROR_MESSAGES.locked
}

/**
 * What to tell the user about an error from a request to the Lattice1. `isExpected` is false
 * for errors Ambire doesn't know, which should be reported.
 */
export const getLatticeErrorMessage = (
  error: unknown
): { message: string; isExpected: boolean } => {
  if (error instanceof LatticeTimeoutError) {
    return { message: LATTICE_ERROR_MESSAGES.unreachable, isExpected: true }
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

/**
 * The session key Ambire pairs with, the same one the Lattice Connector pairs: the same device
 * ID and password give the same key, so a Lattice1 paired before stays paired.
 */
export const deriveLatticeSessionKey = (password: string, deviceId: string): Buffer =>
  crypto
    .createHash('sha256')
    .update(
      Buffer.concat([Buffer.from(password), Buffer.from(deviceId), Buffer.from(LATTICE_APP_NAME)])
    )
    .digest()
