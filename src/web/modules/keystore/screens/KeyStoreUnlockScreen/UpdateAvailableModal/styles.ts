import { StyleSheet, ViewStyle } from 'react-native'

import spacings from '@common/styles/spacings'

interface Style {
  modal: ViewStyle
  content: ViewStyle
  updateButton: ViewStyle
}

const getStyles = () =>
  StyleSheet.create<Style>({
    modal: {
      maxWidth: 360
    },
    // The sheet's header with the X already spaces the content from the top
    content: {
      ...spacings.ph,
      ...spacings.pbXl
    },
    updateButton: {
      width: 192,
      alignSelf: 'center'
    }
  })

export default getStyles
