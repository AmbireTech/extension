import React, { createContext, useContext } from 'react'
import { StyleProp, TextProps, View, ViewStyle } from 'react-native'
import { SvgProps } from 'react-native-svg'

import CheckCircleIcon from '@common/assets/svg/CheckCircleIcon'
import CloseIcon from '@common/assets/svg/CloseIcon'
import ErrorIcon from '@common/assets/svg/ErrorIcon'
import InfoIcon from '@common/assets/svg/InfoIcon'
import WarningIcon from '@common/assets/svg/WarningIcon'
import Button, { Props as ButtonProps } from '@common/components/Button'
import IconButton from '@common/components/IconButton'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import spacings, { ICON_TEXT_GAP } from '@common/styles/spacings'
import { BORDER_RADIUS_NOTICE } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'

import Text, { TextWeight } from '../Text'

type AlertType = 'error' | 'warning' | 'success' | 'info'

interface Props {
  /** Bold, and on the same line as a string `text`, which follows it */
  title?: string | React.ReactNode
  text?: string | React.ReactNode
  type?: AlertType
  style?: ViewStyle
  children?: React.ReactNode
  buttonProps?: ButtonProps
  /**
   * A button shown next to the main one, on its left. Only the default layout supports it,
   * `isButtonTopRight` ignores it. Moves to its own line above the main button when there is no
   * room.
   */
  secondaryButtonProps?: ButtonProps
  /** Places the action button on the top-right, aligned with the title row */
  isButtonTopRight?: boolean
  customIcon?: React.FC<SvgProps>
  withIcon?: boolean
  onClose?: () => void
  /**
   * Turns the alert's own background into a progress bar, filling it from the left with the
   * decorative color of its type. Takes 0 to 1, and leaves the alert as it is when omitted.
   */
  progress?: number
  testID?: string
}

const ICON_MAP = {
  error: ErrorIcon,
  warning: WarningIcon,
  success: CheckCircleIcon,
  info: InfoIcon
}

/** The inline notice's padding, text and icon sizes, from the design */
const NOTICE_FONT_SIZE = 13
const NOTICE_LINE_HEIGHT = 18
const NOTICE_ICON_SIZE = 20
// The icon is a bit taller than a line, so it sits centered on the first line
const ICON_ALIGNED_STYLE: ViewStyle = { marginTop: (NOTICE_LINE_HEIGHT - NOTICE_ICON_SIZE) / 2 }

/** The type of the alert a text is in, so `Alert.Text` takes its color without being told */
const AlertTypeContext = createContext<AlertType>('info')

interface AlertTextProps extends TextProps {
  children: React.ReactNode
  /** Defaults to the type of the alert it is in */
  type?: AlertType
  weight?: TextWeight
  underline?: boolean
}

/** Text in the notice's size and in its type's color, for content an alert's `text` can't hold */
const AlertText: React.FC<AlertTextProps> = ({ children, type, style, ...rest }) => {
  const { theme } = useTheme()
  const alertType = useContext(AlertTypeContext)

  return (
    <Text
      selectable
      fontSize={NOTICE_FONT_SIZE}
      weight="regular"
      color={theme[`${type ?? alertType}Text`]}
      style={[{ lineHeight: NOTICE_LINE_HEIGHT }, style]}
      {...rest}
    >
      {children}
    </Text>
  )
}

/**
 * A button of the notice, for buttons its `buttonProps` can't hold, like one per item. The tint
 * behind it is already grey or coloured, so it is one step off it: a white pill
 */
const AlertButton = React.memo(({ style, ...props }: ButtonProps) => {
  const { theme } = useTheme()

  return (
    <Button
      size="small"
      hasBottomSpacing={false}
      {...props}
      type="secondary"
      style={[{ backgroundColor: theme.primaryBackground }, style] as StyleProp<ViewStyle>}
    />
  )
})

const Alert = ({
  title,
  text,
  type = 'info',
  style,
  children,
  buttonProps,
  secondaryButtonProps,
  isButtonTopRight = false,
  customIcon: CustomIcon,
  withIcon = true,
  onClose,
  progress,
  testID
}: Props) => {
  const Icon = CustomIcon ?? ICON_MAP[type]
  const { t } = useTranslation()
  const { theme } = useTheme()
  const hasProgress = progress !== undefined
  // Set outright rather than animated: an animation runs on the JS thread, which the work
  // that produces the progress in the first place keeps busy, so the fill would paint
  // behind the value it was given and read as less progress than there is
  const progressWidth = `${Math.min(Math.max(progress || 0, 0), 1) * 100}%` as const

  const renderButton = (props: ButtonProps, buttonStyle?: StyleProp<ViewStyle>) => (
    <AlertButton {...props} style={[buttonStyle, props.style] as StyleProp<ViewStyle>} />
  )

  const closeButton = !!onClose && (
    <IconButton
      surface="filled"
      size="small"
      onPress={onClose}
      accessibilityLabel={t('Close')}
      testID="alert-close-button"
      icon={<CloseIcon color={theme.secondaryText} width={10} height={10} />}
    />
  )

  const titleContent = !!title && <AlertText weight="semiBold">{title}</AlertText>
  const textContent = !!text && (typeof text === 'string' ? <AlertText>{text}</AlertText> : text)
  // A title and a string text read as one paragraph, the title as its bold first words
  const isOneParagraph = !!title && typeof text === 'string'
  const paragraph = isOneParagraph ? (
    <AlertText>
      <AlertText weight="semiBold">{title}</AlertText> {text}
    </AlertText>
  ) : (
    titleContent || textContent
  )
  const textBelowTitle = !isOneParagraph && !!title && !!textContent && (
    <View style={spacings.mtMi}>{textContent}</View>
  )

  return (
    <AlertTypeContext.Provider value={type}>
      <View
        role="note"
        style={[
          flexbox.directionRow,
          spacings.ph,
          spacings.pvSm,
          {
            columnGap: ICON_TEXT_GAP,
            borderRadius: BORDER_RADIUS_NOTICE,
            backgroundColor: theme[`${type}Background`]
          },
          // Keeps the fill below inside the rounded corners
          hasProgress && { overflow: 'hidden' },
          style
        ]}
        testID={testID}
      >
        {/* First, so that the content painted after it stays on top */}
        {hasProgress && (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: 0,
              width: progressWidth,
              backgroundColor: theme[`${type}Decorative`]
            }}
          />
        )}
        {/* In a column of its own, so the title, the text, the buttons and the children all start
            at the same left edge, after the icon */}
        {!!withIcon && (
          <View style={ICON_ALIGNED_STYLE}>
            <Icon
              width={NOTICE_ICON_SIZE}
              height={NOTICE_ICON_SIZE}
              // A custom icon may be a logo, drawn in its own colours
              color={CustomIcon ? undefined : theme[`${type}Text`]}
            />
          </View>
        )}
        <View style={flexbox.flex1}>
          {/* Without a title, the text takes its place next to the close or top-right button */}
          <View style={[flexbox.directionRow, flexbox.alignStart]}>
            <View style={[flexbox.flex1, (!!closeButton || isButtonTopRight) && spacings.mrSm]}>
              {paragraph}
            </View>
            {isButtonTopRight && !!buttonProps && renderButton(buttonProps, { flexShrink: 0 })}
            {closeButton}
          </View>
          {textBelowTitle}
          {!isButtonTopRight && (!!buttonProps || !!secondaryButtonProps) && (
            <View style={[flexbox.directionRow, flexbox.wrap, flexbox.justifyEnd]}>
              {!!secondaryButtonProps &&
                renderButton(secondaryButtonProps, [spacings.mlTy, spacings.mtSm])}
              {!!buttonProps && renderButton(buttonProps, [spacings.mlTy, spacings.mtSm])}
            </View>
          )}
          {children}
        </View>
      </View>
    </AlertTypeContext.Provider>
  )
}

Alert.Text = AlertText
Alert.Button = AlertButton

export default Alert
