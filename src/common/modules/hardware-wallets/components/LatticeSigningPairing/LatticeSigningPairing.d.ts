import React from 'react'

import { ExternalKey } from '@ambire-common/interfaces/keystore'

export type LatticeSigningPairingProps = {
  /** The type of the key signing, as only a Lattice1 key can need pairing */
  keyType: ExternalKey['type']
  /** The signing window's content, shown unless signing waits for the Lattice1 */
  children: React.ReactNode
  /**
   * The picture of the device connecting to Ambire. Shown above the content, or below the steps
   * of what to check, like in the Ledger connect sheet
   */
  illustration: React.ReactNode
}

/**
 * In the hardware wallet signing window, shows that Ambire connects to the Lattice1 before
 * signing. When a signature waits for it, asks the user to connect it (there is no saved
 * Lattice1, or it no longer knows Ambire), or tells what to check and offers to try again (it's
 * off, offline or showing another screen), with a way to cancel signing. Otherwise shows
 * `children`. The browser extension only.
 */
declare const LatticeSigningPairing: React.FC<LatticeSigningPairingProps>

export default LatticeSigningPairing
