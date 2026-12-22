import { createContext, useContext } from 'react'

/**
 * Called right before the user turns on a privacy option (a feature, a swap provider or the
 * crash reports), on the screen that provides it. The Custom tab of the privacy setup leaves max
 * privacy with it. Anywhere else, nothing is called, so what the user turns on under max privacy
 * is an exception and max privacy stays on.
 */
const OptOutEnableContext = createContext<(() => void) | undefined>(undefined)

export const OptOutEnableProvider = OptOutEnableContext.Provider

/** What to call right before the user turns on a privacy option, if the screen asks for it */
export const useOnOptOutEnable = () => useContext(OptOutEnableContext)
