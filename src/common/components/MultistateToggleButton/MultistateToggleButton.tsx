import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PressableProps, View, ViewStyle } from 'react-native'

import Text from '@common/components/Text'
import useTheme from '@common/hooks/useTheme'
import { playHaptic } from '@common/services/haptics'

import getStyles from './styles'

interface Props extends PressableProps {
  style?: ViewStyle
  states: { text: string; callback: Function; testID?: string }[]
  /**
   * The selected state, for a parent that decides it (e.g. from the route). Without it, the first
   * state is selected and the button keeps track of the pressed one itself
   */
  activeIndex?: number
}

const MultistateToggleButton = ({ style, states, activeIndex }: Props) => {
  const { styles } = useTheme(getStyles)
  const { t } = useTranslation()
  const [pressedIndex, setPressedIndex] = useState(0)
  const activeState = activeIndex ?? pressedIndex
  const switchState = useCallback(
    (callback: Function, i: number) => {
      if (i !== activeState) playHaptic('selection')
      callback()
      setPressedIndex(i)
    },
    [activeState]
  )
  return (
    <View style={[styles.container, style]} accessibilityRole="tablist">
      {states.map(({ text, callback, testID }, i) => (
        <Text
          style={[styles.element, i === activeState && styles.activeElement]}
          onPress={() => switchState(callback, i)}
          // iOS draws a grey box behind a pressed text; the active pill is the feedback here
          suppressHighlighting
          key={text}
          fontSize={14}
          testID={testID}
          accessibilityRole="tab"
          accessibilityState={{ selected: i === activeState }}
        >
          {t(text)}
        </Text>
      ))}
    </View>
  )
}

export default MultistateToggleButton
