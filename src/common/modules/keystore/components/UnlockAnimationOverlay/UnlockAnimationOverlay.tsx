import React from 'react'
import { Animated, View } from 'react-native'

import AmbireLogoWithBackgroundAndLogotype from '@common/assets/svg/AmbireLogoWithBackgroundAndLogotype'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

type Props = {
  isVisible: boolean
  logoStyle: Animated.WithAnimatedValue<object>
}

const OVERLAY_STYLE = {
  position: 'absolute',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  zIndex: 100
} as const

/** Covers the unlock screen while the logo slides to its center and pulses until the unlock completes */
const UnlockAnimationOverlay = ({ isVisible, logoStyle }: Props) => {
  const { theme } = useTheme()

  if (!isVisible) return null

  return (
    <View style={[OVERLAY_STYLE, flexbox.center, { backgroundColor: theme.primaryBackground }]}>
      <Animated.View style={logoStyle}>
        <AmbireLogoWithBackgroundAndLogotype color={theme.primaryText} style={spacings.mbXl} />
      </Animated.View>
    </View>
  )
}

export default React.memo(UnlockAnimationOverlay)
