import React, { ReactNode } from 'react'
import { TouchableOpacity, View, ViewProps } from 'react-native'

import CheckIcon from '@common/assets/svg/CheckIcon'
import Text, { isViewElement, Props as TextProps } from '@common/components/Text'
import useTheme from '@common/hooks/useTheme'
import { playHaptic } from '@common/services/haptics'
import { DISABLED_OPACITY, hexToRgba } from '@common/styles/utils/common'

import styles, { CHECKBOX_CHECK_SIZE } from './styles'

// Grows the 24 circle towards a 44 tap target
const HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 }

interface Props {
  label?: ReactNode
  labelProps?: TextProps
  onValueChange: (value: boolean) => void
  value: boolean
  children?: any
  style?: ViewProps['style']
  /** For an acknowledgement before something that can't be undone: red when checked */
  isDestructive?: boolean
  isDisabled?: boolean
  testID?: string
}

const Checkbox = ({
  label,
  labelProps,
  children,
  onValueChange,
  value,
  style,
  isDestructive,
  isDisabled,
  testID = 'checkbox'
}: Props) => {
  const { theme } = useTheme()
  const onChange = () => {
    if (!onValueChange) return

    onValueChange(!value)
    playHaptic('selection')
  }

  const checkedFill = isDestructive ? theme.errorFill : theme.primaryAccent
  // White on the red fill in both themes, like a filled destructive button
  const checkColor = isDestructive ? theme.onStatusFill : theme.onAccent
  const circleStyle = [
    styles.checkbox,
    value
      ? { borderColor: checkedFill, backgroundColor: checkedFill }
      : { borderColor: theme.tertiaryBorder }
  ]
  const check = !!value && (
    <CheckIcon width={CHECKBOX_CHECK_SIZE} height={CHECKBOX_CHECK_SIZE} color={checkColor} />
  )
  const accessibility = {
    accessibilityRole: 'checkbox' as const,
    accessibilityState: { checked: value, disabled: isDisabled }
  }
  const disabledStyle = isDisabled && { opacity: DISABLED_OPACITY }

  // Without text, the circle stands on its own, e.g. at the start of a list row
  if (!label && !children) {
    return (
      <View style={[styles.container, style, disabledStyle]}>
        <TouchableOpacity
          style={[circleStyle, styles.bareCheckbox]}
          testID={testID}
          onPress={onChange}
          activeOpacity={0.6}
          disabled={isDisabled}
          hitSlop={HIT_SLOP}
          {...accessibility}
        >
          {check}
        </TouchableOpacity>
      </View>
    )
  }

  const getCardColors = () => {
    if (!value)
      return { backgroundColor: theme.primaryBackground, borderColor: theme.primaryBorder }
    if (isDestructive) {
      return {
        backgroundColor: theme.errorBackground,
        borderColor: hexToRgba(String(theme.errorDecorative), 0.4)
      }
    }

    return { backgroundColor: theme.accentTint, borderColor: theme.accentBorder }
  }

  // With text, the whole card is the tap target
  return (
    <TouchableOpacity
      style={[styles.container, styles.card, getCardColors(), style, disabledStyle]}
      onPress={onChange}
      activeOpacity={0.6}
      disabled={isDisabled}
      {...accessibility}
    >
      {/* The test id stays on the circle, so a test's tap never lands on a link in the label */}
      <View style={[circleStyle, styles.cardCheckbox]} testID={testID}>
        {check}
      </View>
      {/* Shrinks rather than grows, so a card sized to its content still shows the text */}
      <View style={styles.cardLabel}>
        {label && !isViewElement(label) ? (
          <Text type="label" {...labelProps}>
            {label}
          </Text>
        ) : (
          label || children
        )}
      </View>
    </TouchableOpacity>
  )
}

export default React.memo(Checkbox)
