import React, { ReactNode, useState } from 'react'
import {
  BlurEvent,
  ColorValue,
  TextInput,
  TextInputProps,
  TextStyle,
  TouchableOpacityProps,
  View,
  ViewStyle
} from 'react-native'

import InfoIcon from '@common/assets/svg/InfoIcon'
import { createGlobalTooltipDataSet } from '@common/components/GlobalTooltip'
import Text, { TextAppearance } from '@common/components/Text'
import { isMobile, isWeb } from '@common/config/env'
import useAutoFocus from '@common/hooks/useAutoFocus'
import useHover, { AnimatedPressable } from '@common/hooks/useHover'
import useTextInputRemountKey from '@common/hooks/useTextInputRemountKey'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'

import getStyles from './styles'

export interface InputProps extends TextInputProps {
  info?: string | boolean
  // Error message - Active if there is some error message string passed
  error?: string | boolean
  errorType?: 'error' | 'warning'
  label?: string
  isValid?: boolean
  validLabel?: string
  validLabelAppearance?: TextAppearance
  button?: string | ReactNode | null
  buttonProps?: TouchableOpacityProps & {
    withBackground?: boolean
  }
  buttonStyle?: ViewStyle
  onButtonPress?: () => void
  disabled?: boolean
  containerStyle?: ViewStyle | ViewStyle[]
  inputStyle?: ViewStyle | ViewStyle[]
  setInputRef?: (ref: TextInput | null) => void
  inputBorderWrapperRef?: React.RefObject<View>
  nativeInputStyle?: ViewStyle & TextStyle
  inputWrapperStyle?: ViewStyle | ViewStyle[]
  bottomLabelStyle?: TextStyle | TextStyle[]
  leftIcon?: () => ReactNode
  leftIconStyle?: ViewStyle
  tooltip?: {
    id: string
    content: string
  }
  backgroundColor?: ColorValue
  childrenBeforeButtons?: ReactNode
  childrenBelowInput?: ReactNode
  borderless?: boolean
  customInputContent?: ReactNode
  renderConfirmAddress?: () => ReactNode
  preventJumpOnValidationChange?: boolean
  /**
   * Shown below the input while no error, valid label or info takes its place. The space below
   * the input then keeps the height of one line, so swapping these does not move the layout.
   */
  customBottomLabel?: ReactNode
}

const Input = ({
  label,
  button,
  buttonProps,
  buttonStyle,
  info,
  error,
  errorType,
  isValid,
  validLabel,
  validLabelAppearance,
  customBottomLabel,
  onBlur = () => {},
  onFocus = () => {},
  onButtonPress = () => {},
  disabled,
  containerStyle,
  inputStyle,
  nativeInputStyle,
  inputWrapperStyle,
  bottomLabelStyle,
  leftIcon,
  leftIconStyle,
  childrenBeforeButtons,
  childrenBelowInput,
  tooltip,
  borderless,
  setInputRef,
  inputBorderWrapperRef,
  customInputContent,
  editable,
  backgroundColor,
  renderConfirmAddress,
  preventJumpOnValidationChange,
  autoFocus,
  ...rest
}: InputProps) => {
  const { theme, styles } = useTheme(getStyles)
  const { autoFocus: nativeAutoFocus, setInputRef: setAutoFocusInputRef } = useAutoFocus(
    autoFocus,
    setInputRef
  )
  const [bindAnim, animStyle] = useHover({ preset: 'opacityInverted' })
  const [isFocused, setIsFocused] = useState(false)
  const textInputRemountKey = useTextInputRemountKey(rest.value, isFocused)

  const handleOnFocus = (e: BlurEvent) => {
    if (disabled) return
    setIsFocused(true)

    return onFocus(e)
  }
  const handleOnBlur = (e: BlurEvent) => {
    // Always cleared, or a field disabled while focused stays "focused" and is never remounted
    setIsFocused(false)
    if (disabled) return
    return onBlur(e)
  }

  const hasButton = !!button

  const errorStyle: ViewStyle =
    errorType === 'warning'
      ? { borderColor: theme.warningDecorative }
      : { borderColor: theme.errorDecorative, backgroundColor: theme.errorBackground }

  // A valid value or an info keeps the neutral outline: only the hint line under the field says so
  const inputWrapperStyles: ViewStyle[] = [
    styles.inputWrapper,
    {
      backgroundColor: backgroundColor || theme.primaryBackground,
      borderColor: theme.fieldBorder
    },
    isFocused ? { borderColor: theme.primaryAccent } : {},
    error ? errorStyle : {},
    disabled ? styles.disabled : {},
    borderless ? { borderColor: 'transparent', borderWidth: 0 } : {},
    ...(Array.isArray(inputWrapperStyle) ? inputWrapperStyle : [inputWrapperStyle || {}])
  ]

  const inputStyles = [styles.input, !!hasButton && spacings.pr0, inputStyle]

  return (
    <View style={[styles.inputContainer, containerStyle]}>
      {!!label && (
        <View style={[flexbox.directionRow, flexbox.alignCenter, styles.label]}>
          <Text appearance="secondaryText" fontSize={14} weight="medium">
            {label}
          </Text>
          {!!tooltip && (
            <InfoIcon
              width={14}
              height={14}
              color={theme.secondaryText}
              style={spacings.mlMi}
              dataSet={createGlobalTooltipDataSet({ id: tooltip.id, content: tooltip.content })}
            />
          )}
        </View>
      )}
      <View style={{ zIndex: 10 }}>
        <View style={inputWrapperStyles} ref={inputBorderWrapperRef}>
          {!!leftIcon && <View style={[styles.leftIcon, leftIconStyle]}>{leftIcon()}</View>}
          {/* TextInput doesn't support border styles so we wrap it in a View */}
          <View style={[inputStyles, hasButton ? { width: '100%' } : {}]}>
            {customInputContent}
            <TextInput
              key={textInputRemountKey}
              placeholderTextColor={theme.tertiaryText}
              selectionColor={theme.primaryAccent}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="off"
              editable={editable ?? !disabled}
              // A disabled field takes no focus, which a read-only input on web otherwise does
              focusable={!disabled}
              onBlur={handleOnBlur}
              onFocus={handleOnFocus}
              ref={setAutoFocusInputRef}
              autoFocus={nativeAutoFocus}
              // Matches `Text`, which ignores the system's text size setting
              allowFontScaling={false}
              {...rest}
              style={[
                styles.nativeInput,
                !!customInputContent && { position: 'absolute', zIndex: -1, opacity: 0 },
                // Always set, as dropping the key once enabled resets the `pointerEvents` prop on native
                { pointerEvents: disabled ? 'none' : (rest.pointerEvents ?? 'auto') },
                nativeInputStyle
              ]}
            />
          </View>
          {childrenBeforeButtons || null}
          {!!hasButton && (
            <AnimatedPressable
              // The `focusable` prop determines whether a component is user-focusable
              // and appears in the keyboard tab flow. It's missing in the
              // TouchableOpacity props, because it's react-native-web specific, see:
              // {@link https://necolas.github.io/react-native-web/docs/accessibility/#keyboard-focus}
              // @ts-ignore-next-line
              focusable={false}
              onPress={onButtonPress}
              disabled={disabled}
              style={[
                styles.button,
                buttonProps?.withBackground ? styles.buttonWithBackground : {},
                buttonStyle,
                animStyle
              ]}
              {...buttonProps}
              {...bindAnim}
            >
              {typeof button === 'string' || button instanceof String ? (
                <Text weight="medium">{button}</Text>
              ) : (
                button
              )}
            </AnimatedPressable>
          )}
        </View>
        {childrenBelowInput}
      </View>
      <View
        style={[styles.errorContainer, !!customBottomLabel && styles.customBottomLabelContainer]}
      >
        {!!error && (
          <Text
            style={[styles.bottomLabel, bottomLabelStyle]}
            weight="medium"
            fontSize={14}
            appearance={errorType === 'warning' ? 'warningText' : 'errorText'}
          >
            {error}
          </Text>
        )}

        {!!isValid && !!validLabel && !error && (
          <Text
            style={[styles.bottomLabel, bottomLabelStyle]}
            weight="medium"
            fontSize={14}
            appearance={validLabelAppearance || 'successText'}
          >
            {validLabel}
          </Text>
        )}

        {!!info && (
          <Text
            weight="medium"
            appearance="secondaryText"
            style={[styles.bottomLabel, bottomLabelStyle]}
            fontSize={14}
          >
            {info}
          </Text>
        )}
        {!!customBottomLabel && !error && !(isValid && validLabel) && !info && (
          <View style={[styles.bottomLabel, bottomLabelStyle, flexbox.flex1]}>
            {customBottomLabel}
          </View>
        )}
        {!!preventJumpOnValidationChange && !error && !isValid && !info && !customBottomLabel && (
          <Text
            style={[styles.bottomLabel, bottomLabelStyle]}
            weight="medium"
            fontSize={14}
            // Purposefully render a space to keep the input height consistent
          >
            {' '}
          </Text>
        )}
        {isWeb && !!renderConfirmAddress && renderConfirmAddress()}
      </View>
      {isMobile && !!renderConfirmAddress && renderConfirmAddress()}
    </View>
  )
}

export default React.memo(Input)
