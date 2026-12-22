import { captureException } from '@common/config/analytics/CrashAnalytics'
import { isWeb } from '@common/config/env'
import eventBus from '@common/services/event/eventBus'
import { storage } from '@common/services/storage'

/** The `eventBus` event that opens the `TrezorSuiteInfoSheet` */
export const TREZOR_SUITE_INFO_PROMPT = 'trezorSuiteInfoPrompt'

/** Set once the user ticks "Don't show this again" in the `TrezorSuiteInfoSheet` */
export const DO_NOT_SHOW_TREZOR_SUITE_INFO_STORAGE_KEY = 'doNotShowAgainTrezorSuiteInfo'

export type TrezorSuiteInfoPromptParams = {
  /** Called with whether the user went on to connect the Trezor, or closed the sheet */
  onAnswer: (shouldContinue: boolean) => void
}

/**
 * Before anything that opens Trezor Suite (importing from a Trezor or signing with one), shows
 * the two ways Trezor Suite connects the Trezor to Ambire, until the user asks not to see it
 * again. Resolves with whether to go on. Never rejects.
 */
export const ensureTrezorSuiteInfoSeen = async (): Promise<boolean> => {
  // Mobile connects only through the Trezor Suite app, by deep link
  if (!isWeb) return true

  try {
    if (await storage.get(DO_NOT_SHOW_TREZOR_SUITE_INFO_STORAGE_KEY, false)) return true
  } catch (error) {
    // Shows the sheet then, which only costs the user one more tap
    console.error('Failed to read whether to show the Trezor Suite info', error)
    captureException(error)
  }

  // Without a sheet on the page (it's mounted at the root of the app) there's nothing to wait for
  if (!eventBus.events[TREZOR_SUITE_INFO_PROMPT]?.length) return true

  return new Promise<boolean>((resolve) => {
    const params: TrezorSuiteInfoPromptParams = { onAnswer: resolve }
    eventBus.emit(TREZOR_SUITE_INFO_PROMPT, params)
  })
}
