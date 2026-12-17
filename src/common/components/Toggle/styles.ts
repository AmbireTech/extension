import { StyleSheet, ViewStyle } from 'react-native'

import { isWeb } from '@common/config/env'
import spacings from '@common/styles/spacings'
import { ThemeProps } from '@common/styles/themeConfig'
import { getPillRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

/** The iOS switch: a 51 × 31 track with a 27 knob 2 in from its edge */
export const SWITCH_WIDTH = 51
export const SWITCH_HEIGHT = 31
const KNOB_INSET = 2
const KNOB_SIZE = SWITCH_HEIGHT - KNOB_INSET * 2
/** How far the knob moves between off and on */
export const SWITCH_KNOB_TRAVEL = SWITCH_WIDTH - KNOB_SIZE - KNOB_INSET * 2
export const SWITCH_ANIMATION_DURATION = 200
export const SWITCH_DISABLED_OPACITY = 0.4
const KNOB_SHADOW = '0px 3px 8px rgba(0, 0, 0, 0.15), 0px 1px 1px rgba(0, 0, 0, 0.16)'

// A type, not an interface, so it fits `StyleSheet.create`'s index signature
type Style = {
  container: ViewStyle
  track: ViewStyle
  knob: ViewStyle
  label: ViewStyle
}

const getStyles = (theme: ThemeProps) => {
  const styles: Style = {
    container: {
      ...flexbox.directionRow,
      ...flexbox.alignCenter,
      flexShrink: 0
    },
    track: {
      width: SWITCH_WIDTH,
      height: SWITCH_HEIGHT,
      borderRadius: getPillRadius(SWITCH_HEIGHT),
      flexShrink: 0
    },
    knob: {
      position: 'absolute',
      top: KNOB_INSET,
      left: KNOB_INSET,
      width: KNOB_SIZE,
      height: KNOB_SIZE,
      borderRadius: getPillRadius(KNOB_SIZE),
      backgroundColor: theme.switchKnob,
      boxShadow: KNOB_SHADOW,
      ...flexbox.alignCenter,
      ...flexbox.justifyCenter
    },
    label: {
      ...spacings.mlSm
    }
  }

  // The web switch spreads these into DOM styles, which `StyleSheet.create` styles don't support
  return isWeb ? styles : StyleSheet.create<Style>(styles)
}

export default getStyles
