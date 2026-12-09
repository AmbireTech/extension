import { setStringAsync as setClipboardStringAsync } from 'expo-clipboard'

import { playHaptic } from '@common/services/haptics'

/**
 * Copies text to the clipboard. Plays a light haptic once it's copied, the same on every copy
 * in the app, so always copy through this helper rather than `expo-clipboard`.
 */
const setStringAsync = async (text: string) => {
  const isCopied = await setClipboardStringAsync(text)
  if (isCopied) playHaptic('tap')

  return isCopied
}

export { getStringAsync } from 'expo-clipboard'
export { setStringAsync }
