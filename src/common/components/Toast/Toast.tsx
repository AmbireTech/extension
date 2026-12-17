import React, { useCallback } from 'react'
import { View, ViewStyle } from 'react-native'

import Text from '@common/components/Text'
import { Toast as ToastType } from '@common/contexts/toastContext'
import useHover, { AnimatedPressable } from '@common/hooks/useHover'
import useTheme from '@common/hooks/useTheme'
import spacings, { SPACING_SM } from '@common/styles/spacings'
import { THEME_TYPES } from '@common/styles/themeConfig'
import { hexToRgba } from '@common/styles/utils/common'
import { openInTab } from '@common/utils/links'

import { ICON_MAP, parseTextLinks } from './helpers'
import { ParsedTextLink } from './types'

const ICON_CIRCLE_SIZE = 32
const ICON_SIZE = 18
/** Half of the 56 a one-row toast is tall, so it is a pill and its corners stay round on two rows */
const TOAST_RADIUS = 28
/** Wide enough for two rows of a long message, so it never stretches across a wide tab */
const TOAST_MAX_WIDTH = 400
const TOAST_STYLE: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  columnGap: SPACING_SM,
  minHeight: TOAST_RADIUS * 2,
  maxWidth: TOAST_MAX_WIDTH,
  ...spacings.pvSm,
  ...spacings.pl,
  // Between stacked toasts
  ...spacings.mbTy,
  // A little more on the right than on the icon's side, so the text doesn't look cut off
  paddingRight: 20,
  borderRadius: TOAST_RADIUS
}
// Each type's colour washed barely noticeably over the toast. Dark needs about 2 points more
const TONE_WASH_OPACITY = { [THEME_TYPES.LIGHT]: 0.07, [THEME_TYPES.DARK]: 0.09 }

const Toast = ({
  text,
  type = 'success',
  id,
  removeToast
}: ToastType & {
  removeToast: (id: number) => void
}) => {
  const { theme, themeType } = useTheme()
  const [bindAnim, animStyle] = useHover({ preset: 'opacityInverted' })
  const parsedText = parseTextLinks(text)
  const tone = {
    success: theme.successText,
    error: theme.errorText,
    warning: theme.warningText,
    info: theme.primaryAccent
  }[type]
  // White marks on the solid green and red; the yellow and the accent flip with the theme
  const { circle: iconCircleColor, mark: iconColor } = {
    success: { circle: theme.successFill, mark: theme.onStatusFill },
    error: { circle: theme.errorFill, mark: theme.onStatusFill },
    warning: { circle: theme.warningText, mark: theme.primaryBackground },
    info: { circle: theme.primaryAccent, mark: theme.onAccent }
  }[type]
  const Icon = ICON_MAP[type]

  const handleDismiss = useCallback(() => removeToast(id), [id, removeToast])

  return (
    <AnimatedPressable
      onPress={handleDismiss}
      {...bindAnim}
      style={[
        TOAST_STYLE,
        {
          backgroundColor: theme.primaryBackground,
          // Two layers, so it floats visibly above the page: one close, one wide
          boxShadow: `0 0 0 0.5px ${theme.ring as string}, 0 2px 8px ${hexToRgba(
            theme.shadowTone as string,
            0.12
          )}, 0 12px 32px ${hexToRgba(theme.shadowTone as string, 0.28)}`
        },
        animStyle
      ]}
      testID={`${type}-${id}`}
    >
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          borderRadius: TOAST_RADIUS,
          backgroundColor: tone,
          opacity: TONE_WASH_OPACITY[themeType]
        }}
      />
      <View
        style={{
          width: ICON_CIRCLE_SIZE,
          height: ICON_CIRCLE_SIZE,
          borderRadius: ICON_CIRCLE_SIZE / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: iconCircleColor
        }}
      >
        <Icon width={ICON_SIZE} height={ICON_SIZE} color={iconColor} />
      </View>
      <Text selectable fontSize={15} weight="semiBold" style={{ flexShrink: 1, lineHeight: 21 }}>
        {parsedText.map((element: string | ParsedTextLink) => {
          if (typeof element === 'string') {
            return element
          }

          return (
            <Text
              key={`link-${element.index}`}
              fontSize={15}
              weight="semiBold"
              style={{ textDecorationLine: 'underline' }}
              onPress={() => openInTab({ url: element.url })}
            >
              {element.text}
            </Text>
          )
        })}
      </Text>
    </AnimatedPressable>
  )
}

export default React.memo(Toast)
