import React from 'react'
import { View, ViewStyle } from 'react-native'

import CloseIcon from '@common/assets/svg/CloseIcon'
import Text from '@common/components/Text'
import { Toast as ToastType } from '@common/contexts/toastContext'
import { AnimatedPressable, useMultiHover } from '@common/hooks/useHover'
import useTheme from '@common/hooks/useTheme'
import spacings, { SPACING_TY } from '@common/styles/spacings'
import common, { getPillRadius } from '@common/styles/utils/common'
import flexbox from '@common/styles/utils/flexbox'
import { openInTab } from '@common/utils/links'
import { TAB_CONTENT_WIDTH } from '@web/constants/spacings'

import {
  ICON_MAP,
  parseTextLinks,
  TOAST_CLOSE_BACKGROUND_COLOR,
  TOAST_CLOSE_SIZE,
  TOAST_PADDING,
  TOAST_PADDING_LEFT,
  TOAST_RADIUS
} from './helpers'
import { ParsedTextLink } from './types'

// The close circle sits in the text's top-right corner, so the text leaves room for it
const CLOSE_ROOM_STYLE = { minHeight: TOAST_CLOSE_SIZE }
const TEXT_STYLE = { marginRight: TOAST_CLOSE_SIZE + SPACING_TY }

const ANIMATION_VALUES: {
  property: keyof ViewStyle
  from: number
  to: number
}[] = [
  {
    property: 'width',
    from: TOAST_CLOSE_SIZE,
    to: TOAST_CLOSE_SIZE + 4
  },
  {
    property: 'height',
    from: TOAST_CLOSE_SIZE,
    to: TOAST_CLOSE_SIZE + 4
  },
  {
    property: 'top',
    from: 0,
    to: -2
  },
  {
    property: 'right',
    from: 0,
    to: -2
  }
]

const Toast = ({
  text,
  type = 'success',
  id,
  removeToast,
  isTypeLabelHidden
}: ToastType & {
  removeToast: (id: number) => void
}) => {
  const { theme } = useTheme()
  const parsedText = parseTextLinks(text)

  const Icon = ICON_MAP[type]

  const [bindAnim, animStyle] = useMultiHover({
    values: ANIMATION_VALUES
  })

  return (
    <View
      style={{
        maxWidth: TAB_CONTENT_WIDTH,
        width: '100%',
        borderRadius: TOAST_RADIUS,
        ...spacings.mbTy,
        ...common.shadowSecondary
      }}
      testID={`${type}-${id}`}
    >
      <View
        style={[
          { padding: TOAST_PADDING, paddingLeft: TOAST_PADDING_LEFT },
          flexbox.directionRow,
          { borderRadius: TOAST_RADIUS },
          {
            borderWidth: 1,
            backgroundColor: theme[`${type}Background`],
            borderColor: theme[`${type}Decorative`]
          }
        ]}
      >
        <Icon width={20} height={20} color={theme[`${type}Decorative`]} />

        <View style={[flexbox.flex1, CLOSE_ROOM_STYLE, spacings.mlSm]}>
          <Text style={TEXT_STYLE}>
            {!isTypeLabelHidden && (
              <Text
                selectable
                appearance={`${type}Text`}
                fontSize={14}
                weight="semiBold"
                style={{ textTransform: 'capitalize' }}
              >
                {type}:{' '}
              </Text>
            )}
            <Text selectable appearance={`${type}Text`} fontSize={14} weight="semiBold">
              {parsedText.map((element: string | ParsedTextLink) => {
                if (typeof element === 'string') {
                  return element
                }

                return (
                  <Text
                    key={`link-${element.index}`}
                    appearance={type ? `${type}Text` : 'infoText'}
                    fontSize={14}
                    weight="semiBold"
                    style={{ textDecorationLine: 'underline', cursor: 'pointer' } as any}
                    onPress={async () => {
                      await openInTab({ url: element.url })
                    }}
                  >
                    {element.text}
                  </Text>
                )
              })}
            </Text>
          </Text>
          <AnimatedPressable
            {...bindAnim}
            style={{
              ...flexbox.center,
              position: 'absolute',
              right: 0,
              backgroundColor: TOAST_CLOSE_BACKGROUND_COLOR[type],
              borderRadius: getPillRadius(TOAST_CLOSE_SIZE),
              ...animStyle
            }}
            onPress={() => removeToast(id)}
          >
            <CloseIcon width={16} height={16} color={theme[`${type}Decorative`]} />
          </AnimatedPressable>
        </View>
      </View>
    </View>
  )
}

export default Toast
