import { ScrollView, View } from 'react-native'

/** Space left above the row, so it is not hidden right at the top edge */
const SETTINGS_ROW_SCROLL_TOP_OFFSET = 80

/** Scrolls the screen's scroll view so the settings row is near its top */
const scrollToSettingsRow = (target: View | null, scrollView: ScrollView | null) => {
  const innerView = scrollView?.getInnerViewRef()
  if (!target || !scrollView || !innerView) return

  target.measureLayout(innerView, (_x, y) =>
    scrollView.scrollTo({ y: Math.max(y - SETTINGS_ROW_SCROLL_TOP_OFFSET, 0), animated: true })
  )
}

export default scrollToSettingsRow
