import React, { ReactNode } from 'react'
import { View } from 'react-native'

import type { LatticePairingStep } from './useLatticePairing'

/** What a step of connecting a Lattice1 shows, apart from its buttons */
export type LatticeStepParts = {
  /** The step's text, fields or progress */
  content: ReactNode
  /** The step's buttons, or null when it has none (e.g. while connecting) */
  actions: ReactNode
}

/**
 * Places the parts of a step on the screen. The mobile connect screen pins the buttons in its
 * footer, which stays above the keyboard, like the other mobile connect screens
 */
export type LatticeStepLayout = (
  parts: LatticeStepParts & { step: LatticePairingStep }
) => ReactNode

/** The buttons right under the step's content, as the extension and the signing window show them */
export const renderStepInline = ({ content, actions }: LatticeStepParts) => (
  <View>
    {content}
    {actions}
  </View>
)
