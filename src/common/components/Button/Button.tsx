import React, { useCallback, useMemo } from 'react'
import { Animated, ColorValue, PressableProps, TextStyle, ViewStyle } from 'react-native'

import InfoIcon from '@common/assets/svg/InfoIcon'
import { isWeb } from '@common/config/env'
import { AnimatedPressable, useCustomHover, useMultiHover } from '@common/hooks/useHover'
import { AnimatedText } from '@common/hooks/useHover/useHover'
import { AnimationValues } from '@common/hooks/useHover/useMultiHover'
import useTheme from '@common/hooks/useTheme'
import useToast from '@common/hooks/useToast'
import spacings, { SPACING_TY } from '@common/styles/spacings'
import { getPillRadius, hexToRgba } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import useOnEnterKeyPress from '@web/hooks/useOnEnterKeyPress'

import { createGlobalTooltipDataSet } from '../GlobalTooltip'
import getStyles from './styles'

export { BUTTON_HEIGHT } from './styles'

/**
 * The looks of the new design:
 * - `primary`: the accent fill. One per view
 * - `secondary`: the grey fill, for every other action
 * - `danger`: the red tint with red text (Cancel in a request, a destructive secondary action)
 * - `dangerFilled`: the red fill with white text, when the destructive action is the primary one
 * - `outline`: the accent outline with accent text, a quiet link inside a row or card
 *   ("Reduce fee", "Tier details")
 * - `ghost`: no fill until hovered, for a text-only action
 */
type ButtonTypes = 'primary' | 'secondary' | 'danger' | 'dangerFilled' | 'outline' | 'ghost'

// We should rethink these sizes
type ButtonSizes = 'regular' | 'smaller' | 'small' | 'large' | 'tiny'
export interface Props extends PressableProps {
  text?: string
  type?: ButtonTypes
  size?: ButtonSizes
  textStyle?: any
  textUnderline?: boolean
  /** Colours the text, the icon and an `outline`'s border in place of the type's own colour */
  accentColor?: ColorValue
  hasBottomSpacing?: boolean
  containerStyle?: PressableProps['style']
  disabledStyle?: ViewStyle
  forceHoveredStyle?: boolean
  /**
   * Usually an icon next to the text: 20 in buttons 40 or taller, 16 in shorter ones. The button
   * spaces it from the text, so it needs no margin of its own
   */
  children?: React.ReactNode
  childrenPosition?: 'left' | 'right'
  childrenContainerStyle?: ViewStyle
  shouldScaleChildrenOnHover?: boolean
  innerContainerStyle?: (hovered: boolean) => ViewStyle
  testID?: string
  submitOnEnter?: boolean
  tooltipDataSet?: ReturnType<typeof createGlobalTooltipDataSet>
  /** Overrides the style of the info icon that `tooltipDataSet` adds, e.g. to center it */
  tooltipIconStyle?: ViewStyle
}

const buttonTypesWithInnerContainer = ['ghost']

const ButtonInnerContainer = ({
  type,
  forceHoveredStyle,
  children,
  innerContainerStyle,
  ...rest
}: {
  type: ButtonTypes
  forceHoveredStyle?: boolean
  children?: React.ReactNode
  innerContainerStyle?: (hovered: boolean) => ViewStyle
} & PressableProps) => {
  const { theme } = useTheme()

  const buttonInnerContainerColors: { [key in ButtonTypes]: AnimationValues[] } = useMemo(
    () => ({
      primary: [],
      secondary: [],
      danger: [],
      dangerFilled: [],
      outline: [],
      ghost: [
        {
          property: 'backgroundColor',
          from: 'transparent',
          to: theme.fill
        }
      ]
    }),
    [theme]
  )

  const [buttonInnerContainerBind, buttonInnerContainerAnimatedStyle, isHovered] = useMultiHover({
    values: buttonInnerContainerColors[type],
    forceHoveredStyle
  })

  if (buttonInnerContainerColors[type]?.length) {
    return (
      <AnimatedPressable
        style={[
          flexbox.directionRow,
          flexbox.alignCenter,
          spacings.phTy,
          spacings.pvMi,
          { height: 32, borderRadius: getPillRadius(32) },
          buttonInnerContainerAnimatedStyle,
          !!innerContainerStyle && innerContainerStyle(isHovered)
        ]}
        {...buttonInnerContainerBind}
        {...rest}
        onHoverIn={(e) => {
          !!rest.onHoverIn && rest.onHoverIn(e)
          buttonInnerContainerBind.onHoverIn(e)
        }}
        onHoverOut={(e) => {
          !!rest.onHoverOut && rest.onHoverOut(e)
          buttonInnerContainerBind.onHoverOut(e)
        }}
        onPressIn={(e: any) => {
          !!rest.onPressIn && rest.onPressIn(e)
          buttonInnerContainerBind.onPressIn(e)
        }}
        onPressOut={(e: any) => {
          !!rest.onPressOut && rest.onPressOut(e)
          buttonInnerContainerBind.onPressOut(e)
        }}
      >
        {children}
      </AnimatedPressable>
    )
  }

  return children
}

const Button = ({
  type = 'primary',
  size = 'regular',
  accentColor,
  text,
  style = {},
  textStyle = {},
  textUnderline,
  disabled = false,
  hasBottomSpacing = true,
  children,
  disabledStyle,
  forceHoveredStyle = false,
  childrenPosition = 'right',
  childrenContainerStyle,
  shouldScaleChildrenOnHover = true,
  testID,
  submitOnEnter: _submitOnEnter,
  tooltipDataSet,
  tooltipIconStyle,
  onPress,
  ...rest
}: Props) => {
  const { styles, theme } = useTheme(getStyles)
  const { clearToasts } = useToast()
  const submitOnEnter = _submitOnEnter ?? type === 'primary'

  const handlePress = useCallback(
    (e: any) => {
      if (type === 'primary') {
        clearToasts({ type: 'error' })
      }

      onPress?.(e)
    },
    [clearToasts, onPress, type]
  )

  useOnEnterKeyPress({
    action: handlePress,
    disabled: !!disabled || !submitOnEnter
  })

  const buttonColors: {
    [key in ButtonTypes]: AnimationValues[]
  } = useMemo(
    () => ({
      primary: [
        {
          property: 'backgroundColor',
          from: theme.primaryAccent,
          to: theme.primaryAccentHovered
        }
      ],
      secondary: [
        {
          property: 'backgroundColor',
          from: theme.fill,
          to: theme.fillHovered
        }
      ],
      danger: [
        {
          property: 'backgroundColor',
          from: theme.dangerSoft,
          to: theme.dangerSoftHovered
        }
      ],
      dangerFilled: [
        {
          property: 'backgroundColor',
          from: theme.errorFill,
          to: hexToRgba(theme.errorFill, 0.85)
        }
      ],
      outline: [
        {
          property: 'backgroundColor',
          from: hexToRgba(theme.primaryAccent, 0),
          to: hexToRgba(theme.primaryAccent, 0.08)
        }
      ],
      ghost: []
    }),
    [theme]
  )

  const [buttonContainerBind, buttonContainerAnimatedStyle] = useMultiHover({
    values: buttonColors[type],
    forceHoveredStyle
  })

  const containerStyles: { [key in ButtonTypes]: ViewStyle } = {
    primary: styles.buttonContainerFilled,
    secondary: styles.buttonContainerFilled,
    danger: styles.buttonContainerFilled,
    dangerFilled: styles.buttonContainerFilled,
    outline: styles.buttonContainerOutline,
    ghost: styles.buttonContainerGhost
  }

  const containerStylesSizes: { [key in ButtonSizes]: ViewStyle } = {
    large: styles.buttonContainerStylesSizeLarge,
    regular: styles.buttonContainerStylesSizeRegular,
    smaller: styles.buttonContainerStylesSmaller,
    small: styles.buttonContainerStylesSizeSmall,
    tiny: styles.buttonContainerStylesSizeTiny
  }

  const buttonTextColors: {
    [key in ButtonTypes]: AnimationValues[]
  } = useMemo(() => {
    const textColor = (color: ColorValue): AnimationValues[] => [
      { property: 'color', from: color, to: color }
    ]

    return {
      primary: textColor(theme.onAccent),
      secondary: textColor(theme.primaryText),
      danger: textColor(theme.errorText),
      // White on the red fill in both themes: onAccent is dark on the dark theme
      dangerFilled: textColor(theme.onStatusFill),
      outline: textColor(theme.primaryAccent),
      ghost: textColor(theme.primaryText)
    }
  }, [theme])

  const [buttonTextBind, buttonTextAnimatedStyle, isHovered] = useMultiHover({
    values: buttonTextColors[type],
    forceHoveredStyle
  })

  const buttonTextStylesSizes: { [key in ButtonSizes]: TextStyle } = {
    large: styles.buttonTextStylesSizeLarge,
    regular: styles.buttonTextStylesSizeRegular,
    smaller: styles.buttonTextStylesSizeSmaller,
    small: styles.buttonTextStylesSizeSmall,
    tiny: styles.buttonTextStylesSizeTiny
  }

  const [childrenScaleBind, childrenScaleAnimationStyle] = useCustomHover({
    property: 'scaleX',
    values: { from: 1, to: 1.1 }
  })

  const fromColor = buttonTextColors[type][0]?.from
  const toColor = buttonTextColors[type][0]?.to

  const effectiveColor = isHovered ? toColor : fromColor

  const enhancedChildren = React.Children.toArray(children).map((child, index) => {
    if (index === 0 && React.isValidElement(child)) {
      const childProps = child.props as any
      const extraProps: any = {}

      if (childProps.color === undefined) extraProps.color = accentColor || effectiveColor

      extraProps.className = [childProps.className, 'button-icon'].filter(Boolean).join(' ')

      return React.cloneElement(child, extraProps)
    }

    return child
  })

  // The button owns the space between its icon and text, so every icon sits as far from its text
  const iconGap = !!text && enhancedChildren.length > 0 ? SPACING_TY : 0

  return (
    <AnimatedPressable
      testID={testID}
      disabled={disabled}
      style={
        [
          containerStylesSizes[size],
          styles.buttonContainer,
          containerStyles[type],
          !!accentColor && { borderColor: accentColor },
          !hasBottomSpacing && spacings.mb0,
          buttonContainerAnimatedStyle,
          style,
          disabled && disabledStyle ? disabledStyle : {},
          disabled && !disabledStyle ? styles.disabled : {}
        ] as ViewStyle[]
      }
      {...rest}
      onPress={handlePress}
      onHoverIn={(e) => {
        if (buttonTypesWithInnerContainer.includes(type)) return

        buttonContainerBind.onHoverIn(e)
        buttonTextBind.onHoverIn(e)
        childrenScaleBind.onHoverIn(e)

        rest?.onHoverIn && rest.onHoverIn(e)
      }}
      onHoverOut={(e) => {
        if (buttonTypesWithInnerContainer.includes(type)) return

        buttonContainerBind.onHoverOut(e)
        buttonTextBind.onHoverOut(e)
        childrenScaleBind.onHoverOut(e)

        rest?.onHoverOut && rest.onHoverOut(e)
      }}
      onPressIn={(e) => {
        if (buttonTypesWithInnerContainer.includes(type)) return

        buttonContainerBind.onPressIn(e)
        buttonTextBind.onPressIn(e)
        childrenScaleBind.onPressIn(e)

        rest?.onPressIn && rest.onPressIn(e)
      }}
      onPressOut={(e) => {
        if (buttonTypesWithInnerContainer.includes(type)) return

        buttonContainerBind.onPressOut(e)
        buttonTextBind.onPressOut(e)
        childrenScaleBind.onPressOut(e)

        rest?.onPressOut && rest.onPressOut(e)
      }}
    >
      {/* @ts-ignore */}
      <ButtonInnerContainer
        type={type}
        forceHoveredStyle={forceHoveredStyle}
        {...rest}
        onPress={handlePress}
        onHoverIn={(e) => {
          buttonContainerBind.onHoverIn(e)
          buttonTextBind.onHoverIn(e)
          childrenScaleBind.onHoverIn(e)

          rest?.onHoverIn && rest.onHoverIn(e)
        }}
        onHoverOut={(e) => {
          buttonContainerBind.onHoverOut(e)
          buttonTextBind.onHoverOut(e)
          childrenScaleBind.onHoverOut(e)

          rest?.onHoverOut && rest.onHoverOut(e)
        }}
        onPressIn={(e) => {
          buttonContainerBind.onPressIn(e)
          buttonTextBind.onPressIn(e)
          childrenScaleBind.onPressIn(e)

          rest?.onPressIn && rest.onPressIn(e)
        }}
        onPressOut={(e) => {
          buttonContainerBind.onPressOut(e)
          buttonTextBind.onPressOut(e)
          childrenScaleBind.onPressOut(e)

          rest?.onPressOut && rest.onPressOut(e)
        }}
      >
        {childrenPosition === 'left' && (
          <Animated.View
            style={[
              { marginRight: iconGap },
              childrenContainerStyle || {
                transform: [
                  {
                    scale: shouldScaleChildrenOnHover
                      ? (childrenScaleAnimationStyle.scaleX as number)
                      : 1
                  }
                ]
              }
            ]}
          >
            {enhancedChildren}
          </Animated.View>
        )}

        {!!text && (
          <AnimatedText
            selectable={false}
            style={[
              styles.buttonText,
              !!textUnderline && styles.buttonTextUnderline,
              buttonTextStylesSizes[size],
              { ...buttonTextAnimatedStyle },
              !!accentColor && { color: accentColor },
              textStyle
            ]}
          >
            {text}
          </AnimatedText>
        )}
        {!!tooltipDataSet && isWeb && (
          <InfoIcon
            width={16}
            height={16}
            style={{
              ...flexbox.alignSelfStart,
              ...spacings.mlMi,
              ...tooltipIconStyle
            }}
            dataSet={tooltipDataSet}
          />
        )}

        {childrenPosition === 'right' && (
          <Animated.View
            style={[
              { marginLeft: iconGap },
              childrenContainerStyle || {
                transform: [
                  {
                    scale: shouldScaleChildrenOnHover
                      ? (childrenScaleAnimationStyle.scaleX as number)
                      : 1
                  }
                ]
              }
            ]}
          >
            {enhancedChildren}
          </Animated.View>
        )}
      </ButtonInnerContainer>
    </AnimatedPressable>
  )
}

export default React.memo(Button)
