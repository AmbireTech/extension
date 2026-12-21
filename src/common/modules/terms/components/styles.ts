import { StyleSheet, TextStyle } from 'react-native'

import spacings from '@common/styles/spacings'

interface Styles {
  text: TextStyle
}

const styles = StyleSheet.create<Styles>({
  text: {
    ...spacings.mb
  }
})

export default styles
