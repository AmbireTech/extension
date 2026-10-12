import React, { useEffect, useState } from 'react'
import { Animated, StyleSheet, View } from 'react-native'

import AmbireLogoWithBackgroundAndLogotype from '@common/assets/svg/AmbireLogoWithBackgroundAndLogotype'
import flexbox from '@common/styles/utils/flexbox'

const DIMMED_OPACITY = 0.5

type Props = {
  /**
   * Starts the pulse from a dimmed logo. Meant for splash screens that stay up for a while,
   * as on the fast ones a dimmed logo only flashes for a moment before the screen is gone.
   */
  shouldStartDimmed?: boolean
}

const Splash = ({ shouldStartDimmed = false }: Props) => {
  const [opacity] = useState(() => new Animated.Value(shouldStartDimmed ? DIMMED_OPACITY : 1))

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 900,
          useNativeDriver: true
        }),
        Animated.timing(opacity, {
          toValue: DIMMED_OPACITY,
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
