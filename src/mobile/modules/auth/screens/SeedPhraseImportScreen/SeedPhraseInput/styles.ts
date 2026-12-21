import { StyleSheet, TextStyle, ViewStyle } from 'react-native'

import { getTextTypeStyle } from '@common/components/Text'

type Styles = {
  inputWrapper: ViewStyle
  nativeInput: TextStyle
}

const getStyles = () =>
  StyleSheet.create<Styles>({
    inputWrapper: {
      backgroundColor: 'transparent',
      maxHeight: 150
    },
    // Must match the children rendered inside the native input
    nativeInput: {
      // The line height too, as its children have it (multiline, so it does not misalign the text)
      ...getTextTypeStyle('body'),
      padding: 0
    }
  })

export default getStyles
