import { ScrollView, View } from 'react-native'

/** Scrolls the settings row to the middle of its scrolling parent */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const scrollToSettingsRow = (target: View | null, scrollView: ScrollView | null) => {
  // react-native-web renders the host view as a DOM element
  ;(target as unknown as HTMLElement | null)?.scrollIntoView({
    behavior: 'smooth',
    block: 'center'
  })
}

export default scrollToSettingsRow
