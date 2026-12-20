import { StyleSheet, TextStyle } from 'react-native'

import { getTextTypeStyle } from '@common/components/Text'
import { FONT_FAMILIES } from '@common/hooks/useFonts'
import spacings from '@common/styles/spacings'

interface Styles {
  text: TextStyle
  bold: TextStyle
}

const styles = StyleSheet.create<Styles>({
  text: {
    ...spacings.mb,
    ...getTextTypeStyle('body')
  },
  bold: {
    fontFamily: FONT_FAMILIES.SEMI_BOLD
  }
})

export default styles
