import React, { useEffect, useRef } from 'react'
import { Animated, StyleSheet, View } from 'react-native'

import AmbireLogoWithBackgroundAndLogotype from '@common/assets/svg/AmbireLogoWithBackgroundAndLogotype'
import flexbox from '@common/styles/utils/flexbox'

const Splash = () => {
  const opacity = useRef(new Animated.Value(0.5)).current

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 900,
          useNativeDriver: true
        }),
        Animated.timing(opacity, {
          toValue: 0.5,
          duration: 900,
          useNativeDriver: true
        })
      ])
    )

    animation.start()

    return () => {
      animation.stop()
    }
  }, [opacity])

  return (
    <View style={[StyleSheet.absoluteFill, flexbox.center]}>
      <Animated.View style={[flexbox.alignCenter, flexbox.justifyCenter, { opacity }]}>
        <AmbireLogoWithBackgroundAndLogotype />
      </Animated.View>
    </View>
  )
}

export default React.memo(Splash)
