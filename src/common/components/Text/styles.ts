import { StyleSheet, TextStyle } from 'react-native'

import {
  FONT_FAMILIES,
  GEIST_MONO_FONT_FAMILIES,
  ROBOTO_FONT_FAMILIES
} from '@common/hooks/useFonts/constants'

export type TextWeight =
  | 'light'
  | 'regular'
  | 'medium'
  | 'semiBold'
  | 'number_light'
  | 'number_regular'
  | 'number_medium'
  | 'number_bold'
  | 'number_black'
  | 'mono_regular'

/**
 * The role of a text, which sets its size, line height and weight. Every size is Apple's
 * iOS size × 0.927, so Poppins (8% taller letters than SF Pro) reads like the iOS text style.
 */
export type TextType =
  /** 32/40 Roboto bold: the balance and a token price (iOS Large title) */
  | 'bigNumber'
  /** 26/32 semibold: the title of an entry screen or an empty state (iOS Title 1) */
  | 'hero'
  /** 20/26 semibold: page and sheet titles, the amount being typed (iOS Title 2) */
  | 'title'
  /** 18/24 semibold: the heading of a content block, never above a list of rows (iOS Title 3) */
  | 'heading'
  /** 16/22 medium: row and card titles (iOS Body) */
  | 'rowTitle'
  /** 14/20 semibold: button labels, 16 looked bigger than iOS's next to Poppins. The 32 tall button uses `caption` in semibold */
  | 'button'
  /** 14/20 regular: body text, descriptions, notices and the text in fields (iOS Subheadline) */
  | 'body'
  /** 14/18 regular: the grey second line of a row, so a two-line row stays 64 tall */
  | 'rowSubtitle'
  /** 14/20 medium: field labels, chips, tabs and segmented controls, banner titles */
  | 'label'
  /** 14/20 medium: the heading above a group of rows or a card. Table column headers use `caption` in medium */
  | 'sectionHeading'
  /** 12/16 regular: hints, captions, the text under a field, addresses (iOS Footnote) */
  | 'caption'
  /** 11/14 semibold: count badges and small tags, the smallest text (iOS Caption 1) */
  | 'badge'

/** The size, line height and default weight of every text type */
export const TEXT_TYPES: Record<
  TextType,
  { fontSize: number; lineHeight: number; weight: TextWeight }
> = {
  bigNumber: { fontSize: 32, lineHeight: 40, weight: 'number_bold' },
  hero: { fontSize: 26, lineHeight: 32, weight: 'semiBold' },
  title: { fontSize: 20, lineHeight: 26, weight: 'semiBold' },
  heading: { fontSize: 18, lineHeight: 24, weight: 'semiBold' },
  rowTitle: { fontSize: 16, lineHeight: 22, weight: 'medium' },
  button: { fontSize: 14, lineHeight: 20, weight: 'semiBold' },
  body: { fontSize: 14, lineHeight: 20, weight: 'regular' },
  rowSubtitle: { fontSize: 14, lineHeight: 18, weight: 'regular' },
  label: { fontSize: 14, lineHeight: 20, weight: 'medium' },
  sectionHeading: { fontSize: 14, lineHeight: 20, weight: 'medium' },
  caption: { fontSize: 12, lineHeight: 16, weight: 'regular' },
  badge: { fontSize: 11, lineHeight: 14, weight: 'semiBold' }
}

/** The font family of every weight */
export const TEXT_WEIGHTS: Record<TextWeight, string> = {
  light: FONT_FAMILIES.LIGHT,
  regular: FONT_FAMILIES.REGULAR,
  medium: FONT_FAMILIES.MEDIUM,
  semiBold: FONT_FAMILIES.SEMI_BOLD,
  number_light: ROBOTO_FONT_FAMILIES.LIGHT,
  number_regular: ROBOTO_FONT_FAMILIES.REGULAR,
  number_medium: ROBOTO_FONT_FAMILIES.MEDIUM,
  number_bold: ROBOTO_FONT_FAMILIES.BOLD,
  number_black: ROBOTO_FONT_FAMILIES.BLACK,
  mono_regular: GEIST_MONO_FONT_FAMILIES.REGULAR
}

/** Poppins' ascent plus descent, in ems, which is the line height it gets when none is set */
const POPPINS_TEXT_BOX_RATIO = 1.4

/**
 * The size and a matching line height for text that no type fits, like letters inside an icon.
 * Pass it in `style`, as `Text` takes no size of its own.
 */
export const getFontSizeStyle = (fontSize: number): TextStyle => ({
  fontSize,
  lineHeight: Math.round(fontSize * POPPINS_TEXT_BOX_RATIO)
})

/**
 * The size, line height and font family of a text type, for text drawn without `Text`
 * (a `TextInput`, a web element). Pass `weight` only where the design asks for another one.
 */
export const getTextTypeStyle = (type: TextType, weight?: TextWeight): TextStyle => ({
  fontSize: TEXT_TYPES[type].fontSize,
  lineHeight: TEXT_TYPES[type].lineHeight,
  fontFamily: TEXT_WEIGHTS[weight ?? TEXT_TYPES[type].weight]
})

const styles = StyleSheet.create({
  underline: {
    textDecorationLine: 'underline'
  }
})

export default styles
