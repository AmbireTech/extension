import { requireOptionalNativeModule } from 'expo'
import * as Haptics from 'expo-haptics'

import { isAndroid } from '@common/config/env'
import { syncStorage } from '@common/services/storage'

import type { HapticMoment } from './types'

// A negative flag, so haptics stay on for everyone who never touched the setting
const HAPTICS_DISABLED_STORAGE_KEY = 'hapticsDisabled'

// Missing on an app binary built before expo-haptics was added (an OTA bundle on an old build)
const isNativeModuleAvailable = !!requireOptionalNativeModule('ExpoHaptics')

let isEnabled = syncStorage.get(HAPTICS_DISABLED_STORAGE_KEY) !== 'true'

// Android system constants follow the phone's touch feedback setting and feel crisp on
// cheaper phones, where plain impacts buzz. Android has no warning constant.
const PLAY_ANDROID: Record<HapticMoment, () => Promise<void>> = {
  success: () => Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm),
  error: () => Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Reject),
  warning: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),
  selection: () => Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Segment_Tick),
  commit: () => Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Long_Press),
  tap: () => Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Context_Click)
}

const PLAY_IOS: Record<HapticMoment, () => Promise<void>> = {
  success: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
  error: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
  warning: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),
  selection: () => Haptics.selectionAsync(),
  commit: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),
  tap: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
}

const PLAY = isAndroid ? PLAY_ANDROID : PLAY_IOS

// One go-ahead can pass through several steps (a completed hold, then the signing it starts),
// and each of them plays `commit`. Within this window they play once.
const COMMIT_REPEAT_WINDOW_MS = 1000
let lastCommitAt = 0

const playHaptic = (moment: HapticMoment) => {
  if (!isEnabled || !isNativeModuleAvailable) return
  if (moment === 'commit') {
    const now = Date.now()
    if (now - lastCommitAt < COMMIT_REPEAT_WINDOW_MS) return
    lastCommitAt = now
  }

  PLAY[moment]().catch((error) => {
    console.warn(`Haptics: failed to play "${moment}"`, error)
  })
}

const isHapticsEnabled = () => isEnabled

const setHapticsEnabled = (shouldEnable: boolean) => {
  isEnabled = shouldEnable
  if (shouldEnable) {
    syncStorage.remove(HAPTICS_DISABLED_STORAGE_KEY)
    return
  }
  syncStorage.set(HAPTICS_DISABLED_STORAGE_KEY, 'true')
}

export { playHaptic, isHapticsEnabled, setHapticsEnabled }
export type { HapticMoment }
