import type { HapticMoment } from './types'

/** Plays the haptic for a moment. Does nothing on web, or when the user turned haptics off. */
export const playHaptic: (moment: HapticMoment) => void
/** Whether the user's "Haptic feedback" setting is on. On by default. */
export const isHapticsEnabled: () => boolean
/** Saves the user's "Haptic feedback" setting on the device. */
export const setHapticsEnabled: (shouldEnable: boolean) => void
export type { HapticMoment }
