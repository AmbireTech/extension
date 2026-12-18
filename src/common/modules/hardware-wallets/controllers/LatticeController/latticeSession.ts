import crypto from 'crypto'
import { isHexString } from 'ethers'

import { LATTICE_APP_NAME } from './latticePairing'

/**
 * Where the saved Lattice1 session is kept. In the extension and the mobile app these are the
 * keystore methods, which keep it encrypted with the main key. It isn't part of the data the
 * two sync, so each pairs on its own.
 */
export type LatticeSessionStore = {
  /**
   * Whether sessions can be read and saved. False before the wallet has a password (on the
   * first setup), when there is no saved session and a new one has to wait to be saved.
   */
  isReady: () => boolean
  get: () => Promise<string | null>
  set: (session: string) => Promise<void>
  clear: () => Promise<void>
}

/**
 * What is saved of a paired Lattice1: enough to talk to it again without asking the user. It
 * has the session key the Lattice was paired with, never the password the key was made from,
 * and no SDK state (wallets, firmware), which is read fresh from the device on every connect.
 */
export type LatticeSession = {
  deviceId: string
  /** The session key, hex without 0x */
  privKey: string
  baseUrl: string
  appName: string
}

const getNonEmptyString = (value: object, key: keyof LatticeSession): string | null => {
  const field: unknown = Reflect.get(value, key)
  if (typeof field !== 'string' || !field) return null

  return field
}

export const serializeLatticeSession = (session: LatticeSession): string => JSON.stringify(session)

/**
 * The saved Lattice1 session, or null when the saved data isn't one. Never throws, as a parse
 * error message can quote the saved data, which has the session key.
 */
export const parseLatticeSession = (saved: string): LatticeSession | null => {
  let parsed: unknown
  try {
    parsed = JSON.parse(saved)
  } catch {
    return null
  }
  if (!parsed || typeof parsed !== 'object') return null

  const deviceId = getNonEmptyString(parsed, 'deviceId')
  const privKey = getNonEmptyString(parsed, 'privKey')
  const baseUrl = getNonEmptyString(parsed, 'baseUrl')
  const appName = getNonEmptyString(parsed, 'appName')
  if (!deviceId || !privKey || !baseUrl || !appName) return null
  if (!isHexString(`0x${privKey}`, 32)) return null

  return { deviceId, privKey, baseUrl, appName }
}

/**
 * The session key Ambire pairs with, from the device ID, the password and `LATTICE_APP_NAME`.
 * In the extension it's the same key the Lattice Connector paired with, so a Lattice1 paired
 * before stays paired. The mobile app pairs under its own name, so its key differs and its first
 * connection asks for the code the Lattice1 shows.
 */
export const deriveLatticeSessionKey = (password: string, deviceId: string): Buffer =>
  crypto
    .createHash('sha256')
    .update(
      Buffer.concat([Buffer.from(password), Buffer.from(deviceId), Buffer.from(LATTICE_APP_NAME)])
    )
    .digest()
