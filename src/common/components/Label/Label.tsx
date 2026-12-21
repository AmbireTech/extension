import React, { useMemo } from 'react'
import { TextStyle, View, ViewStyle } from 'react-native'

import InfoIcon from '@common/assets/svg/InfoIcon'
import CheckCircleIcon from '@common/assets/svg/CheckCircleIcon'
import WarningIcon from '@common/assets/svg/WarningIcon'
import Text from '@common/components/Text'
import { isMobile } from '@common/config/env'
import useTheme from '@common/hooks/useTheme'
import spacings from '@common/styles/spacings'
import flexbox from '@common/styles/utils/flexbox'
import textStyles from '@common/styles/utils/text'

import getStyles from './styles'

type Props = {
  text: string
  type: 'error' | 'warning' | 'info' | 'success'
  hasBottomSpacing?: boolean
  hasRightSpacing?: boolean
  customTextStyle?: TextStyle
  style?: ViewStyle
  isCentered?: boolean
  children?: React.ReactNode
}

/** A warning or note in place, on the item it is about: an icon next to text, in one size */
const LABEL_FONT_SIZE = 14
// 16 next to text, like the rest of the icons that sit next to text
const LABEL_ICON_SIZE = 16

const ICON_MAP = {
  error: WarningIcon,
  warning: WarningIcon,
  info: InfoIcon,
  success: CheckCircleIcon
}

const Label = ({
  text,
  type,
  hasBottomSpacing = true,
  hasRightSpacing = true,
  customTextStyle = {},
  style = {},
  isCentered = false,
  children
}: Props) => {
  const { styles, theme } = useTheme(getStyles)
  const textParts = useMemo(() => {
    let offset = 0

    return text.split(' ').map((word) => {
      const part = { key: `${offset}-${word}`, value: word }
      offset += word.length + 1

      return part
    })
  }, [text])

  const textStyle = [
    textStyles.left,
    type === 'warning' && styles.warningText,
    type === 'error' && styles.errorText,
    customTextStyle
  ]
  const Icon = ICON_MAP[type]
  // In the type's text colour, like the icon of a notice
  const icon = (
    <Icon color={theme[`${type}Text`]} width={LABEL_ICON_SIZE} height={LABEL_ICON_SIZE} />
  )

  if (isCentered) {
    return (
      <View
        style={[
          styles.container,
          !!hasBottomSpacing && spacings.mbTy,
          !!hasRightSpacing && spacings.mrTy,
          { flexDirection: 'column', alignItems: 'center' },
          style
        ]}
      >
        <View style={spacings.mbMi}>{icon}</View>
        <View
          style={[flexbox.directionRow, flexbox.alignCenter, flexbox.justifyCenter, flexbox.wrap]}
        >
          {textParts.map((part) => (
            <Text
              key={part.key}
              fontSize={LABEL_FONT_SIZE}
              weight="regular"
              style={[textStyle, { textAlign: 'center' }]}
            >
              {`${part.value} `}
            </Text>
          ))}
          {children}
        </View>
      </View>
    )
  }

  if (children) {
    return (
      <View
        style={[
          styles.container,
          !!hasBottomSpacing && spacings.mbTy,
          !!hasRightSpacing && spacings.mrTy,
          style
        ]}
      >
        <View style={spacings.mrTy}>{icon}</View>
        <View style={[flexbox.directionRow, flexbox.alignCenter, flexbox.wrap, flexbox.flex1]}>
          {textParts.map((part) => (
            <Text key={part.key} fontSize={LABEL_FONT_SIZE} weight="regular" style={textStyle}>
              {`${part.value} `}
            </Text>
          ))}
          {children}
        </View>
      </View>
    )
  }

  return (
    <View
      style={[
        styles.container,
        !!hasBottomSpacing && spacings.mbTy,
        !!hasRightSpacing && spacings.mrTy,
        style
      ]}
    >
      <View style={spacings.mrTy}>{icon}</View>
      <Text
        fontSize={LABEL_FONT_SIZE}
        weight="regular"
        style={[textStyle, isMobile ? { flexShrink: 1 } : undefined]}
      >
        {text}
      </Text>
    </View>
  )
}

export default Label
