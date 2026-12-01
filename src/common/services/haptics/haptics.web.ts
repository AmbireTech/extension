import type { HapticMoment } from './types'

// The web app and the extension have no haptics
const playHaptic: (moment: HapticMoment) => void = () => {}

const isHapticsEnabled = () => false

const isPhoneTouchFeedbackOff = async () => false

const setHapticsEnabled: (shouldEnable: boolean) => void = () => {}

export { playHaptic, isHapticsEnabled, isPhoneTouchFeedbackOff, setHapticsEnabled }
export type { HapticMoment }
