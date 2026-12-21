import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import { View } from 'react-native'

import { ScrollContainerContext } from '@common/contexts/scrollContainerContext'
import useRoute from '@common/hooks/useRoute'
import { SettingsItemId } from '@common/modules/settings/constants/settingsItems'

import scrollToSettingsRow from './scrollToSettingsRow'

/** Lets the screen lay out before the row is measured and scrolled to */
const SCROLL_AFTER_LAYOUT_DELAY_MS = 300

// Shared by all rows, so going back to a page does not highlight its row again
let lastHandledLocationKey: string | undefined

/**
 * Scrolls to and briefly highlights the settings row that a settings search result opened.
 * Put `targetRef` on the row's view and render the highlight with `onEnd={endHighlight}` while
 * `isHighlighted` is true. `isHighlighted` stays false for every other row.
 */
const useSettingsSearchTarget = (settingsItemId?: SettingsItemId) => {
  const { state, key } = useRoute()
  const scrollRef = useContext(ScrollContainerContext)
  const targetRef = useRef<View>(null)
  const [isHighlighted, setIsHighlighted] = useState(false)
  const isTarget = !!settingsItemId && state?.settingsItemId === settingsItemId

  useEffect(() => {
    if (!isTarget || key === lastHandledLocationKey) return

    const scrollTimeout = setTimeout(() => {
      lastHandledLocationKey = key
      scrollToSettingsRow(targetRef.current, scrollRef.current)
      setIsHighlighted(true)
    }, SCROLL_AFTER_LAYOUT_DELAY_MS)

    return () => clearTimeout(scrollTimeout)
  }, [isTarget, key, scrollRef])

  const endHighlight = useCallback(() => setIsHighlighted(false), [])

  return { targetRef, isHighlighted, endHighlight }
}

export default useSettingsSearchTarget
