import React from 'react'
import { StyleProp, TextProps, View, ViewStyle } from 'react-native'
import { SvgProps } from 'react-native-svg'

import ErrorIcon from '@common/assets/svg/ErrorIcon'
import InfoIcon from '@common/assets/svg/InfoIcon'
import CheckCircleIcon from '@common/assets/svg/CheckCircleIcon'
import WarningIcon from '@common/assets/svg/WarningIcon'
import Alert from '@common/components/Alert'
import { Props as ButtonProps } from '@common/components/Button'
import useTheme from '@common/hooks/useTheme'
import spacings, { CARD_PADDING, SPACING_SM } from '@common/styles/spacings'
import { BORDER_RADIUS_NOTICE } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

import Text, { TextWeight } from '../Text'

interface Props {
  /** Bold, above the text */
  title?: string | React.ReactNode
  text?: string | React.ReactNode
  type?: 'error' | 'warning' | 'success' | 'info'
  style?: ViewStyle
  children?: React.ReactNode
  buttonProps?: ButtonProps
  customIcon?: React.FC<SvgProps>
  withIcon?: boolean
  testID?: string
}

const ICON_MAP = {
  error: ErrorIcon,
  warning: WarningIcon,
  success: CheckCircleIcon,
  info: InfoIcon
}

/** The notice's sizes, from the design: an icon over a bold title and the text, all centred */
const TITLE_FONT_SIZE = 15
const TEXT_FONT_SIZE = 13
const TEXT_LINE_HEIGHT = 18
const ICON_SIZE = 24

interface AlertVerticalTextProps extends TextProps {
  children: React.ReactNode
  type?: Props['type']
  weight?: TextWeight
}

/** Text in the notice's size and in its type's colour, for content its `text` can't hold */
const AlertVerticalText: React.FC<AlertVerticalTextProps> = ({
  children,
  type = 'info',
  weight = 'regular',
  style,
  ...rest
}) => {
  return (
    <Text
      selectable
      fontSize={TEXT_FONT_SIZE}
      weight={weight}
      style={[{ lineHeight: TEXT_LINE_HEIGHT, textAlign: 'center' }, style]}
      appearance={`${type}Text`}
      {...rest}
    >
      {children}
    </Text>
  )
}

/** The inline notice for free content: its type's tint, with an icon over a centred title and text */
const AlertVertical = ({
  title,
  text,
  type = 'info',
  style,
  children,
  buttonProps,
  customIcon: CustomIcon,
  withIcon = true,
  testID
}: Props) => {
  const Icon = ICON_MAP[type]
  const { theme } = useTheme()

  return (
    <View
      style={[
        { borderRadius: BORDER_RADIUS_NOTICE },
        flexbox.alignCenter,
        {
          // A card of free content: 16 on every side
          padding: CARD_PADDING,
          backgroundColor: theme[`${type}Background`]
        },
        style
      ]}
      testID={testID}
    >
      {!!withIcon && (
        <View style={{ marginBottom: SPACING_SM }}>
          {CustomIcon ? (
            <CustomIcon />
          ) : (
            <Icon width={ICON_SIZE} height={ICON_SIZE} color={theme[`${type}Text`]} />
          )}
        </View>
      )}
      {!!title && (
        <Text
          selectable
          appearance={`${type}Text`}
          fontSize={TITLE_FONT_SIZE}
          weight="semiBold"
          style={[!!text && spacings.mbMi, { textAlign: 'center' }]}
        >
          {title}
        </Text>
      )}
      {!!text && (
        <View style={{ maxWidth: '100%' }}>
          {typeof text === 'string' ? (
            <AlertVerticalText type={type}>{text}</AlertVerticalText>
          ) : (
            text
          )}
        </View>
      )}
      {!!buttonProps && (
        <Alert.Button
          {...buttonProps}
          style={[spacings.mtSm, buttonProps.style] as StyleProp<ViewStyle>}
        />
      )}
      {children}
    </View>
  )
}

AlertVertical.Text = AlertVerticalText

export default AlertVertical
