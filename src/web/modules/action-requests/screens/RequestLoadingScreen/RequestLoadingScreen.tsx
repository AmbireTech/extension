import React from 'react'
import { StyleSheet, View } from 'react-native'

import Spinner from '@common/components/Spinner'
import flexbox from '@common/styles/utils/flexbox'

/** Shown in the request window while an app's transaction is still being prepared */
const RequestLoadingScreen = () => (
  <View style={[StyleSheet.absoluteFill, flexbox.center]}>
    <Spinner />
  </View>
)

export default React.memo(RequestLoadingScreen)
