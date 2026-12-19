import { StyleSheet, ViewStyle } from 'react-native'

import spacings from '@common/styles/spacings'

interface Style {
  container: ViewStyle
}

const styles = StyleSheet.create<Style>({
  container: {
    position: 'absolute',
    width: '100%',
    zIndex: 999,
    elevation: 20,
    alignItems: 'center',
    // A toast floats above the page, so it keeps off the content's 16 edges
    ...spacings.phLg
  }
})

export default styles
