import React from 'react'

import { ExternalKey } from '@ambire-common/interfaces/keystore'

export type LatticeSigningPairingProps = {
  /** The type of the key signing, as only a Lattice1 key can need pairing */
  keyType: ExternalKey['type']
  /** The signing window's content, shown unless the Lattice1 needs connecting */
  children: React.ReactNode
}

/**
 * In the hardware wallet signing window, asks the user to connect the Lattice1 when a signature
 * waits for it (there is no saved Lattice1, or it no longer knows Ambire), with a way to cancel
 * signing. Otherwise shows `children`. The browser extension only.
 */
declare const LatticeSigningPairing: React.FC<LatticeSigningPairingProps>

export default LatticeSigningPairing
