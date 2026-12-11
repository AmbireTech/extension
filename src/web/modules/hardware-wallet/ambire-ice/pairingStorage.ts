import { browser } from '@web/constants/browserapi'

import { AMBIRE_ICE_PAIRING_STORAGE_KEY } from './constants'

/**
 * What the extension keeps after pairing with an Ambire Ice, so that later connections
 * (from the background) skip the pairing code: the host's THP static key and the credentials
 * the device issued for it. The credentials only work together with that key.
 */
export type AmbireIcePairing = {
  /** Hex of the host's Curve25519 static private key */
  staticKey: string
  credentials: {
    trezor_static_public_key: string
    credential: string
    autoconnect?: boolean
  }[]
}

export const getAmbireIcePairing = async (): Promise<AmbireIcePairing | null> => {
  const { [AMBIRE_ICE_PAIRING_STORAGE_KEY]: pairing } = await browser.storage.local.get(
    AMBIRE_ICE_PAIRING_STORAGE_KEY
  )

  return (pairing as AmbireIcePairing | undefined) ?? null
}

export const setAmbireIcePairing = async (pairing: AmbireIcePairing) => {
  await browser.storage.local.set({ [AMBIRE_ICE_PAIRING_STORAGE_KEY]: pairing })
}
