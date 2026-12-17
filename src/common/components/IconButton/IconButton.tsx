import React, { ComponentProps, FC, ReactNode, useCallback } from 'react'
import { ColorValue, StyleProp, View, ViewStyle } from 'react-native'

import useHover, { AnimatedPressable } from '@common/hooks/useHover'
import useTheme from '@common/hooks/useTheme'
import { ThemeProps } from '@common/styles/themeConfig'
import flexbox from '@common/styles/utils/flexbox'

/**
 * The circle of an icon button in a row, a card or a field. `large` ends a row or card and holds
 * a 20 icon. `small` sits next to a value (a 16 icon) or clears a field (an 8 icon)
 */
export const ICON_BUTTON_SIZES = { large: 36, small: 30 } as const

export type IconButtonSize = keyof typeof ICON_BUTTON_SIZES

/**
 * What the circle sits on, as it is one step off it. `white`: a white card or field (the circle
 * is grey). `filled`: a grey or tinted card (the circle is white). `changing`: a row that turns
 * from grey to white on hover, where a darker grey shows on both.
 */
export type IconButtonSurface = 'white' | 'filled' | 'changing'

export const getIconButtonBackground = (theme: ThemeProps, surface: IconButtonSurface) => {
  const backgrounds = {
    white: theme.fill,
    filled: theme.primaryBackground,
    changing: theme.hoverBackground
  }
  return backgrounds[surface]
}

/** The surface of a button inside a field: the field is white unless the caller fills it */
export const getFieldIconButtonSurface = (
  theme: ThemeProps,
  fieldBackground?: ColorValue
): IconButtonSurface =>
  fieldBackground && fieldBackground !== theme.primaryBackground ? 'filled' : 'white'

// The smallest tap area of a control, drawn smaller or not
const MIN_TAP_SIZE = 44

// Faded like the other disabled buttons, without changing their colors
const DISABLED_STYLE = { opacity: 0.3 }

type Props = Omit<ComponentProps<typeof AnimatedPressable>, 'children' | 'style'> & {
  /** Drawn in `theme.secondaryText`, at the size its `size` holds */
  icon: ReactNode
  accessibilityLabel: string
  size?: IconButtonSize
  surface?: IconButtonSurface
  style?: StyleProp<ViewStyle>
}

/**
 * An icon-only button inside a row, a card or a field: a circle one step off what it sits on, so it
 * reads as its own button and never as a bare glyph. The header buttons are `HeaderButton`.
 */
const IconButton: FC<Props> = ({
  icon,
  size = 'large',
  surface = 'white',
  disabled,
  style,
  onHoverIn,
  onHoverOut,
  ...rest
}) => {
  const { theme } = useTheme()
  const [bindAnim, animStyle] = useHover({ preset: 'opacityInverted' })
  const circleSize = ICON_BUTTON_SIZES[size]

  // A caller's own hover handlers run on top of the fade, not in place of it
  const handleHoverIn = useCallback(
    (event: Parameters<typeof bindAnim.onHoverIn>[0]) => {
      bindAnim.onHoverIn(event)
      onHoverIn?.(event as never)
    },
    [bindAnim, onHoverIn]
  )
  const handleHoverOut = useCallback(
    (event: Parameters<typeof bindAnim.onHoverOut>[0]) => {
      bindAnim.onHoverOut(event)
      onHoverOut?.(event as never)
    },
    [bindAnim, onHoverOut]
  )

  return (
    <View style={[disabled && DISABLED_STYLE, style]}>
      <AnimatedPressable
        accessibilityRole="button"
        hitSlop={(MIN_TAP_SIZE - circleSize) / 2}
        disabled={disabled}
        {...bindAnim}
        {...rest}
        onHoverIn={handleHoverIn}
        onHoverOut={handleHoverOut}
        style={[
          flexbox.center,
          {
            width: circleSize,
            height: circleSize,
            borderRadius: circleSize / 2,
            backgroundColor: getIconButtonBackground(theme, surface)
          },
          animStyle
        ]}
      >
        {icon}
      </AnimatedPressable>
    </View>
  )
}

export default React.memo(IconButton)
