import { requireOptionalNativeModule } from 'expo'
import * as Haptics from 'expo-haptics'
import { Platform } from 'react-native'

import { isAndroid } from '@common/config/env'
import { syncStorage } from '@common/services/storage'

import type { HapticMoment } from './types'

// A negative flag, so haptics stay on for everyone who never touched the setting
const HAPTICS_DISABLED_STORAGE_KEY = 'hapticsDisabled'

// Missing on an app binary built before expo-haptics was added (an OTA bundle on an old build)
const hapticsNativeModule = requireOptionalNativeModule<{
  areAndroidHapticsSupported?: boolean
  isTouchFeedbackEnabledAsync?: () => Promise<boolean>
}>('ExpoHaptics')
const isNativeModuleAvailable = !!hapticsNativeModule

let isEnabled = syncStorage.get(HAPTICS_DISABLED_STORAGE_KEY) !== 'true'

const ANDROID_SEGMENT_TICK_MIN_SDK = 34

// Android system constants are crisp and follow the phone's touch feedback setting, but only
// motors with predefined effects play them. Android has no warning constant.
const PLAY_ANDROID_SYSTEM: Record<HapticMoment, () => Promise<void>> = {
  success: () => Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm),
  error: () => Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Reject),
  warning: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),
  selection: () =>
    Number(Platform.Version) >= ANDROID_SEGMENT_TICK_MIN_SDK
      ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Segment_Tick)
      : Haptics.selectionAsync(),
  commit: () => Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Long_Press),
  tap: () => Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Context_Click)
}

// iOS, and Android phones without predefined effects (`areAndroidHapticsSupported` false or
// missing on an older binary), where the system constants are dropped without an error
const PLAY_DEFAULT: Record<HapticMoment, () => Promise<void>> = {
  success: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
  error: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
  warning: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),
  selection: () => Haptics.selectionAsync(),
  commit: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),
  tap: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
}

const isAndroidSystemPlayer = isAndroid && !!hapticsNativeModule?.areAndroidHapticsSupported
const PLAY = isAndroidSystemPlayer ? PLAY_ANDROID_SYSTEM : PLAY_DEFAULT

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

// Only the Android system constants follow the phone's "Touch feedback" setting. The reader is
// missing on a binary built before it was added, where nothing can be told
const isPhoneTouchFeedbackOff = async () => {
  if (!isAndroidSystemPlayer || !hapticsNativeModule?.isTouchFeedbackEnabledAsync) return false

  return !(await hapticsNativeModule.isTouchFeedbackEnabledAsync())
}

const setHapticsEnabled = (shouldEnable: boolean) => {
  isEnabled = shouldEnable
  if (shouldEnable) {
    syncStorage.remove(HAPTICS_DISABLED_STORAGE_KEY)
    return
  }
  syncStorage.set(HAPTICS_DISABLED_STORAGE_KEY, 'true')
}

export { playHaptic, isHapticsEnabled, isPhoneTouchFeedbackOff, setHapticsEnabled }
export type { HapticMoment }
