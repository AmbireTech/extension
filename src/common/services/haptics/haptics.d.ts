import type { HapticMoment } from './types'

/** Plays the haptic for a moment. Does nothing on web, or when the user turned haptics off. */
export const playHaptic: (moment: HapticMoment) => void
/** Whether the user's "Haptic feedback" setting is on. On by default. */
export const isHapticsEnabled: () => boolean
/**
 * Whether the phone's own "Touch feedback" setting is off, so the system drops most of the app's
 * haptics. Only on Android; always false elsewhere.
 */
export const isPhoneTouchFeedbackOff: () => Promise<boolean>
/** Saves the user's "Haptic feedback" setting on the device. */
export const setHapticsEnabled: (shouldEnable: boolean) => void
export type { HapticMoment }
