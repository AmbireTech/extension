import React, { ReactNode, useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PressableProps, View, ViewStyle } from 'react-native'

import Text from '@common/components/Text'
import useHover, { AnimatedPressable } from '@common/hooks/useHover'
import useTheme from '@common/hooks/useTheme'
import { playHaptic } from '@common/services/haptics'

import getStyles from './styles'

type ToggleState = {
  text: string
  callback: Function
  testID?: string
  /** Shown before the text, e.g. to mark the state that is in use apart from the selected one */
  icon?: ReactNode
  /** Shown after the text, e.g. a count */
  accessory?: ReactNode
}

interface Props extends PressableProps {
  style?: ViewStyle
  states: ToggleState[]
  /**
   * The selected state, for a parent that decides it (e.g. from the route). Without it, the first
   * state is selected and the button keeps track of the pressed one itself
   */
  activeIndex?: number
}

type StateButtonProps = Omit<ToggleState, 'callback'> & {
  index: number
  isActive: boolean
  onPress: (index: number) => void
}

const StateButton = ({
  text,
  testID,
  icon,
  accessory,
  index,
  isActive,
  onPress
}: StateButtonProps) => {
  const { styles } = useTheme(getStyles)
  const { t } = useTranslation()
  const [bindAnim, animStyle] = useHover({ preset: 'opacityInverted' })
  const handlePress = useCallback(() => onPress(index), [index, onPress])

  return (
    <AnimatedPressable
      style={[styles.element, isActive ? styles.activeElement : animStyle]}
      onPress={handlePress}
      testID={testID}
      accessibilityRole="tab"
      accessibilityState={{ selected: isActive }}
      {...bindAnim}
    >
      {icon}
      <Text
        type="label"
        weight={isActive ? 'semiBold' : undefined}
        style={[styles.text, isActive && styles.activeText]}
      >
        {t(text)}
      </Text>
      {accessory}
    </AnimatedPressable>
  )
}

const MemoizedStateButton = React.memo(StateButton)

const MultistateToggleButton = ({ style, states, activeIndex }: Props) => {
  const { styles } = useTheme(getStyles)
  const [pressedIndex, setPressedIndex] = useState(0)
  const activeState = activeIndex ?? pressedIndex
  const switchState = useCallback(
    (i: number) => {
      if (i !== activeState) playHaptic('selection')
      states[i]?.callback()
      setPressedIndex(i)
    },
    [activeState, states]
  )
  return (
    <View style={[styles.container, style]} accessibilityRole="tablist">
      {states.map(({ text, testID, icon, accessory }, i) => (
        <MemoizedStateButton
          key={text}
          text={text}
          testID={testID}
          icon={icon}
          accessory={accessory}
          index={i}
          isActive={i === activeState}
          onPress={switchState}
        />
      ))}
    </View>
  )
}

export default MultistateToggleButton
