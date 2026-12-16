import React, { ReactNode } from 'react'
import { ColorValue, TouchableOpacity, View, ViewProps } from 'react-native'

import CheckCircleFilledIcon from '@common/assets/svg/CheckCircleFilledIcon'
import Text, { Props as TextProps } from '@common/components/Text'
import useTheme from '@common/hooks/useTheme'
import { playHaptic } from '@common/services/haptics'
import flexboxStyles from '@common/styles/utils/flexbox'

import styles from './styles'

interface Props {
  label?: ReactNode
  labelProps?: TextProps
  onValueChange: (value: boolean) => void
  value: boolean
  children?: any
  style?: ViewProps['style']
  checkboxWrapperStyle?: ViewProps['style']
  uncheckedBorderColor?: ColorValue
  checkedColor?: ColorValue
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
  checkboxWrapperStyle,
  uncheckedBorderColor,
  checkedColor,
  isDisabled,
  testID = 'checkbox'
}: Props) => {
  const { theme } = useTheme()
  const onChange = () => {
    if (!onValueChange) return

    onValueChange(!value)
    playHaptic('selection')
  }

  return (
    <View style={[styles.container, style, isDisabled && { opacity: 0.6 }]}>
      <View style={[styles.checkboxWrapper, checkboxWrapperStyle]}>
        <TouchableOpacity
          style={[
            styles.webCheckbox,
            {
              borderColor: value
                ? checkedColor || theme.successDecorative
                : uncheckedBorderColor || theme.tertiaryBorder
            },
            !!value && { backgroundColor: checkedColor || theme.successDecorative }
          ]}
          testID={testID}
          onPress={onChange}
          activeOpacity={0.6}
          disabled={isDisabled}
        >
          {!!value && (
            <CheckCircleFilledIcon
              color={checkedColor || theme.successDecorative}
              checkColor={theme.neutral100}
            />
          )}
        </TouchableOpacity>
      </View>
      {/* Without a label or children this would be an empty `flex: 1` view, taking up
      all the space next to the checkbox and pushing whatever follows it out of view */}
      {(!!label || !!children) && (
        <View style={flexboxStyles.flex1}>
          {label ? (
            <Text
              shouldScale={false}
              onPress={onChange}
              appearance="secondaryText"
              fontSize={12}
              {...labelProps}
            >
              {label}
            </Text>
          ) : (
            children
          )}
        </View>
      )}
    </View>
  )
}

export default React.memo(Checkbox)
