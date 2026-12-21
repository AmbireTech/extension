import React from 'react'
import { TextProps, TextStyle } from 'react-native'

import Text, { TextType } from '../Text'
import styles from './styles'

type TitleTypes = 'regular' | 'small'

interface Props extends TextProps {
  type?: TitleTypes
  hasBottomSpacing?: boolean
  color?: string
}

const titleTextTypes: { [key in TitleTypes]: TextType } = {
  regular: 'title',
  small: 'rowTitle'
}

const titleStyles: { [key in TitleTypes]: TextStyle } = {
  regular: styles.titleRegular,
  small: styles.titleSmall
}

const Title: React.FC<Props> = ({
  type = 'regular',
  style = {},
  hasBottomSpacing = true,
  children,
  color
}: Props) => (
  <Text
    type={titleTextTypes[type]}
    style={[
      titleStyles[type],
      !!hasBottomSpacing && styles.bottomSpacing,
      !!color && { color },
      style
    ]}
  >
    {children}
  </Text>
)

export default Title
