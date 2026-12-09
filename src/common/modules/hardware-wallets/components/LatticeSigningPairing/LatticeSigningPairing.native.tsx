import React from 'react'

import type { LatticeSigningPairingProps } from './LatticeSigningPairing'

// The Lattice1 is supported in the browser extension only
const LatticeSigningPairing = ({ illustration, children }: LatticeSigningPairingProps) => (
  <>
    {illustration}
    {children}
  </>
)

export default LatticeSigningPairing
