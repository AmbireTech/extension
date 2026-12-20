import React, { useContext } from 'react'
import { ColorValue, StyleSheet, Text as RNText, TextProps, TextStyle, View } from 'react-native'

import { isAndroid } from '@common/config/env'
import useTheme from '@common/hooks/useTheme'
import { SheetHeaderTitleContext } from '@common/components/BottomSheet/SheetHeaderRow/SheetHeaderTitleContext'

import styles, { TEXT_TYPES, TEXT_WEIGHTS, TextType, TextWeight } from './styles'

export type { TextType, TextWeight }
export type TextAppearance =
  | 'primaryAccent'
  | 'primaryText'
  | 'secondaryText'
  | 'tertiaryText'
  | 'successText'
  | 'warningText'
  | 'errorText'
  | 'infoText'
  | 'linkText'

export interface Props extends TextProps {
  underline?: boolean
  /** The role of the text, which sets its size, line height and weight */
  type?: TextType
  /** Overrides the type's weight. Only for what the type can't say, like the picked tab */
  weight?: TextWeight
  appearance?: TextAppearance
  /** Overrides the type's size. Avoid it: every size comes from a type */
  fontSize?: number
  color?: ColorValue | false
  dataSet?: { [key: string]: string }
}

/** Built once per type, so a text doesn't allocate its size style on every render */
const TYPE_STYLES = Object.fromEntries(
  Object.entries(TEXT_TYPES).map(([type, { fontSize, lineHeight }]) => [
    type,
    { fontSize, lineHeight, letterSpacing: 0 }
  ])
) as Record<TextType, TextStyle>

const LEFT_ALIGN_STYLE: TextStyle = { textAlign: 'left' }

/**
 * Whether a title or description prop is a `View`, to render it as it is rather than in a `Text`:
 * a view inside a `Text` sits on the text's baseline on iOS, which lifts it above the line
 */
export const isViewElement = (node: React.ReactNode) =>
  React.isValidElement(node) && node.type === View

const Text: React.FC<Props> = ({
  type = 'body',
  weight,
  appearance = 'primaryText',
  children,
  underline,
  fontSize,
  color,
  style = {},
  numberOfLines,
  onTextLayout,
  ...rest
}) => {
  const { theme } = useTheme()

  // Every appearance names the theme colour it uses, so the colour is read straight off
  // the theme. Building a map of all nine of them to read one, on every render of every
  // one of the hundreds of texts a screen holds, is what this replaces.
  const appearanceColor: ColorValue = theme[appearance]
  // In the title of a native sheet's header: it wraps up to the caller's `numberOfLines` (once moved
  // left) and reports its lines, so the row can move a long title left and line the buttons up with line one
  const sheetHeaderTitle = useContext(SheetHeaderTitleContext)
  const handleTextLayout: TextProps['onTextLayout'] = sheetHeaderTitle
    ? (e) => {
        const { lines } = e.nativeEvent
        sheetHeaderTitle.reportLines(lines.length, lines[0]?.height ?? 0)
        onTextLayout?.(e)
      }
    : onTextLayout

  return (
    <RNText
      style={StyleSheet.flatten([
        { color: theme.primaryText },
        TYPE_STYLES[type],
        {
          fontFamily: TEXT_WEIGHTS[weight ?? TEXT_TYPES[type].weight],
          ...(isAndroid ? { includeFontPadding: false } : {})
        },
        !!underline && styles.underline,
        !!fontSize && {
          fontSize,
          // In case there is a custom `fontSize` passed, reset the `lineHeight`,
          // otherwise, one must also provide a different lineHeight than
          // the default one when using a custom `fontSize`.
          lineHeight: undefined
        },
        !!appearance && { color: appearanceColor },
        !!color && { color },
        style,
        sheetHeaderTitle?.align === 'left' && LEFT_ALIGN_STYLE
      ])}
      numberOfLines={sheetHeaderTitle?.isLineCapIgnored ? undefined : numberOfLines}
      onTextLayout={handleTextLayout}
      // The layouts have fixed heights, so the system's text size setting would crowd or clip the text
      allowFontScaling={false}
      {...rest}
    >
      {children}
    </RNText>
  )
}
export default React.memo(Text)
