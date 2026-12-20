import React, { useCallback } from 'react'
import { StyleSheet } from 'react-native'

import Text from '@common/components/Text'
import useTheme from '@common/hooks/useTheme'
import { DISABLED_OPACITY } from '@common/styles/utils/common'

import getStyles, { SWITCH_ANIMATION_DURATION, SWITCH_KNOB_TRAVEL } from './styles'
import { ToggleProps } from './Toggle'

const TRANSITION = `${SWITCH_ANIMATION_DURATION}ms ease`

const Toggle: React.FC<ToggleProps> = ({
  id,
  isOn,
  onToggle,
  label,
  labelProps,
  children,
  disabled,
  stopPropagation,
  style,
  testID
}) => {
  const { theme, styles } = useTheme(getStyles)
  const handleOnToggle: React.ChangeEventHandler<HTMLInputElement> = (e) => {
    onToggle(e.target.checked)
  }
  const handleClick = useCallback<React.MouseEventHandler<HTMLLabelElement>>(
    (event) => {
      if (stopPropagation) event.stopPropagation()
    },
    [stopPropagation]
  )

  return (
    <label
      htmlFor={id}
      onClick={handleClick}
      data-testid={testID}
      style={{
        ...(styles.container as React.CSSProperties),
        display: 'flex',
        cursor: disabled ? 'default' : 'pointer',
        opacity: disabled ? DISABLED_OPACITY : 1,
        // The caller's style, like on native, e.g. a margin
        ...(StyleSheet.flatten(style) as React.CSSProperties)
      }}
    >
      <input
        style={{ display: 'none' }}
        type="checkbox"
        role="switch"
        checked={isOn}
        id={id}
        onChange={handleOnToggle}
        disabled={disabled}
      />
      <div
        style={{
          ...(styles.track as React.CSSProperties),
          position: 'relative',
          transition: `background-color ${TRANSITION}`,
          backgroundColor: String(isOn ? theme.switchOn : theme.switchOff)
        }}
      >
        <div
          style={{
            ...(styles.knob as React.CSSProperties),
            display: 'flex',
            boxSizing: 'border-box',
            transition: `transform ${TRANSITION}`,
            transform: isOn ? `translateX(${SWITCH_KNOB_TRAVEL}px)` : undefined
          }}
        >
          {children}
        </div>
      </div>
      {!!label && (
        <Text style={styles.label} fontSize={12} weight="medium" {...labelProps}>
          {label}
        </Text>
      )}
    </label>
  )
}

export default React.memo(Toggle)
