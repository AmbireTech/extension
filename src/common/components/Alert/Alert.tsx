import React from 'react'
import { StyleProp, TextProps, TextStyle, View, ViewStyle } from 'react-native'
import { SvgProps } from 'react-native-svg'

import CloseIcon from '@common/assets/svg/CloseIcon'
import ErrorIcon from '@common/assets/svg/ErrorIcon'
import InfoIcon from '@common/assets/svg/InfoIcon'
import CheckCircleIcon from '@common/assets/svg/CheckCircleIcon'
import WarningIcon from '@common/assets/svg/WarningIcon'
import Button, { Props as ButtonProps } from '@common/components/Button'
import IconButton from '@common/components/IconButton'
import { useTranslation } from '@common/config/localization'
import useTheme from '@common/hooks/useTheme'
import { THEME_TYPES } from '@common/styles/themeConfig'
import spacings, { ICON_TEXT_GAP } from '@common/styles/spacings'
import { BORDER_RADIUS_NOTICE } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import { getUiType } from '@common/utils/uiType'

import Text, { TextWeight } from '../Text'

interface Props {
  title?: string | React.ReactNode
  titleWeight?: TextWeight
  text?: string | React.ReactNode
  type?: 'error' | 'warning' | 'success' | 'info'
  style?: ViewStyle
  children?: React.ReactNode
  size?: 'sm' | 'md'
  isTypeLabelHidden?: boolean
  buttonProps?: ButtonProps
  /**
   * An outline button shown next to the main one, on its left. Only the default layout supports
   * it, `isButtonTopRight` ignores it. Moves to its own line above the main button when there is
   * no room.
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

type AlertSeverity = 'error' | 'warning' | 'success' | 'info'

const ALERT_PRIMARY_BUTTON_BG_KEY: Record<
  AlertSeverity,
  {
    light: 'error300' | 'warning300' | 'success300' | 'info300'
    dark: 'error300' | 'warning400' | 'success400' | 'info300'
  }
> = {
  error: { light: 'error300', dark: 'error300' },
  warning: { light: 'warning300', dark: 'warning400' },
  success: { light: 'success300', dark: 'success400' },
  info: { light: 'info300', dark: 'info300' }
}

type AlertPrimaryButtonProps = Omit<ButtonProps, 'type'> & {
  severity: AlertSeverity
}

const AlertPrimaryButton = React.memo(
  ({ severity, style, textStyle, ...rest }: AlertPrimaryButtonProps) => {
    const { theme, themeType } = useTheme()
    const backgroundColorKey =
      themeType === THEME_TYPES.DARK
        ? ALERT_PRIMARY_BUTTON_BG_KEY[severity].dark
        : ALERT_PRIMARY_BUTTON_BG_KEY[severity].light
    const backgroundColor = theme[backgroundColorKey] as string
    const textColor =
      themeType === THEME_TYPES.LIGHT ? '#FFFFFF' : (theme[`${severity}100`] as string)

    return (
      <Button
        {...rest}
        type="info"
        accentColor={textColor}
        style={[{ backgroundColor, borderWidth: 0 }, style] as StyleProp<ViewStyle>}
        textStyle={[{ color: textColor }, textStyle] as StyleProp<TextStyle>}
      />
    )
  }
)

const { isPopup } = getUiType()

const DEFAULT_SM_FONT_SIZE = 14
const DEFAULT_MD_FONT_SIZE = 16
// The title is at least as tall as the icon and centered in that height, so a one-line
// title lines up with the icon's middle, and a longer one keeps the icon on its first line
const ICON_ALIGNED_TITLE_STYLE: ViewStyle = { minHeight: 24, justifyContent: 'center' }

interface AlertTextProps extends TextProps {
  children: React.ReactNode
  size?: Props['size']
  type?: Props['type']
}

const AlertText: React.FC<AlertTextProps> = ({ children, size = 'md', type = 'info', ...rest }) => {
  const isSmall = size === 'sm' || isPopup
  const fontSize = !isSmall ? DEFAULT_MD_FONT_SIZE : DEFAULT_SM_FONT_SIZE

  return (
    <Text selectable fontSize={fontSize - 2} weight="regular" appearance="secondaryText" {...rest}>
      {children}
    </Text>
  )
}

const Alert = ({
  title,
  titleWeight,
  text,
  type = 'info',
  style,
  children,
  size = 'md',
  isTypeLabelHidden = true,
  buttonProps,
  secondaryButtonProps,
  isButtonTopRight = false,
  customIcon: CustomIcon,
  withIcon = true,
  onClose,
  progress,
  testID
}: Props) => {
  const Icon = ICON_MAP[type]
  const { t } = useTranslation()
  const { theme } = useTheme()
  const isSmall = size === 'sm' || isPopup
  const fontSize = !isSmall ? DEFAULT_MD_FONT_SIZE : DEFAULT_SM_FONT_SIZE
  const hasProgress = progress !== undefined
  // Set outright rather than animated: an animation runs on the JS thread, which the work
  // that produces the progress in the first place keeps busy, so the fill would paint
  // behind the value it was given and read as less progress than there is
  const progressWidth = `${Math.min(Math.max(progress || 0, 0), 1) * 100}%` as const

  const renderButton = (buttonStyle?: StyleProp<ViewStyle>) => {
    if (!buttonProps) return null

    const {
      style: buttonStyleFromProps,
      type: _buttonTypeFromProps,
      textStyle: buttonTextStyleFromProps,
      size: buttonSizeOverride,
      hasBottomSpacing: buttonHasBottomSpacing,
      text: buttonText,
      onPress: buttonOnPress,
      ...restButtonProps
    } = buttonProps

    return (
      <AlertPrimaryButton
        {...restButtonProps}
        severity={type}
        text={buttonText}
        onPress={buttonOnPress}
        size={buttonSizeOverride ?? 'small'}
        hasBottomSpacing={buttonHasBottomSpacing ?? false}
        textStyle={buttonTextStyleFromProps}
        style={[buttonStyle, buttonStyleFromProps] as StyleProp<ViewStyle>}
      />
    )
  }

  const secondaryButton = !!secondaryButtonProps && (
    <Button
      type="outline"
      size="small"
      hasBottomSpacing={false}
      {...secondaryButtonProps}
      style={[spacings.mlTy, spacings.mtSm, secondaryButtonProps.style] as StyleProp<ViewStyle>}
    />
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

  const titleContent = !!title && (
    <Text>
      {!isTypeLabelHidden && (
        <Text
          selectable
          appearance="primaryText"
          fontSize={fontSize}
          weight={titleWeight || 'semiBold'}
          style={{ textTransform: 'capitalize' }}
        >
          {type}:{' '}
        </Text>
      )}
      <Text
        selectable
        appearance="primaryText"
        fontSize={fontSize}
        weight={titleWeight || 'semiBold'}
      >
        {title}
      </Text>
    </Text>
  )

  const textContent =
    !!text &&
    (typeof text === 'string' ? (
      <AlertText size={size} type={type}>
        {text}
      </AlertText>
    ) : (
      text
    ))

  // The title and the text read as one paragraph
  const titleRowMarginBottom = text ? spacings.mbMi : {}

  return (
    <View
      style={[
        // The inline notice: 12 above and below, 16 on the sides, at every size
        spacings.ph,
        spacings.pvSm,
        flexbox.directionRow,
        { borderRadius: BORDER_RADIUS_NOTICE },
        {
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
        <View style={{ marginRight: ICON_TEXT_GAP }}>
          {CustomIcon ? (
            <CustomIcon width={24} height={24} />
          ) : (
            <Icon width={24} height={24} color={theme[`${type}Text`]} />
          )}
        </View>
      )}
      <View style={flexbox.flex1}>
        {isButtonTopRight ? (
          <>
            <View style={[flexbox.directionRow, flexbox.alignStart, titleRowMarginBottom]}>
              {!!title && (
                <View
                  style={[flexbox.flex1, spacings.mrSm, !!withIcon && ICON_ALIGNED_TITLE_STYLE]}
                >
                  {titleContent}
                </View>
              )}
              {renderButton({ flexShrink: 0 })}
              {closeButton}
            </View>
            {textContent}
          </>
        ) : (
          <>
            {/* Without a title, the text takes its place next to the icon and the close button */}
            <View
              style={[flexbox.directionRow, flexbox.alignStart, !!title && titleRowMarginBottom]}
            >
              <View
                style={[
                  flexbox.flex1,
                  !!closeButton && spacings.mrSm,
                  !!withIcon && ICON_ALIGNED_TITLE_STYLE
                ]}
              >
                {title ? titleContent : textContent}
              </View>
              {closeButton}
            </View>
            {!!title && textContent}
            {(!!buttonProps || !!secondaryButtonProps) && (
              <View style={[flexbox.directionRow, flexbox.wrap, flexbox.justifyEnd]}>
                {secondaryButton}
                {renderButton({ ...spacings.mlTy, ...spacings.mtSm })}
              </View>
            )}
          </>
        )}
        {children}
      </View>
    </View>
  )
}

Alert.Text = AlertText

export default Alert
