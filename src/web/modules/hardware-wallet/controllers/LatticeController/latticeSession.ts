import { isHexString } from 'ethers'

/**
 * Where the saved Lattice1 session is kept. In the extension these are the keystore methods,
 * which keep it encrypted with the main key.
 */
export type LatticeSessionStore = {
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
