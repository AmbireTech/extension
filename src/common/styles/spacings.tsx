import { Dimensions, ImageStyle, StyleSheet, TextStyle, ViewStyle } from 'react-native'

import { isWeb } from '@common/config/env'

interface Style {
  [key: string]: TextStyle | ViewStyle | ImageStyle
}

export const SPACING_MI: number = 4
export const SPACING_TY: number = 8
export const SPACING_SM: number = 12
export const SPACING: number = 16
export const SPACING_MD: number = 20
export const SPACING_LG: number = 24
export const SPACING_XL: number = 32
export const SPACING_2XL: number = 48
export const SPACING_3XL: number = 64
export const SPACING_4XL: number = 96

/**
 * The gap from the safe-area line to the top of a screen's first card, and of a toast, which
 * lines up with it. Devices with a notch or Dynamic Island already reserve a gap below it within
 * the top inset, so the full gap would make the space above the card visibly larger than the
 * horizontal one. Devices without a notch (and web, where the inset is 0) get the gap in full
 */
export const getTopContentGap = (safeAreaTop: number) =>
  safeAreaTop > SPACING_XL ? SPACING_MI : SPACING_SM

// Spacings by role, from the design's spacing table. Every spacing is even and from the scale
// above; 6 only between a field and its label or hint.
/** The one screen edge on phone-sized views: cards, rows, fields, buttons and floating bars */
export const SCREEN_MARGIN = SPACING
/** Content margin inside the extension tab's card */
export const TAB_CARD_MARGIN = SPACING_MD
/** Padding of a card that holds free content (forms, summaries). A card of rows has none */
export const CARD_PADDING = SPACING
/** Side padding of a row, so rows, headings, labels and field text share one line */
export const ROW_PADDING = SPACING
/** Vertical padding of a row, on top of its 52 / 64 minimum height */
export const ROW_VERTICAL_PADDING = SPACING_SM
/** Minimum height of a one-line row */
export const ROW_MIN_HEIGHT = 52
/** Minimum height of a two-line row, or of a row with a 40+ icon */
export const ROW_TWO_LINES_MIN_HEIGHT = 64
/** Between an icon (avatar, token, app, glyph) and the text next to it */
export const ICON_TEXT_GAP = SPACING_SM
/** Between items of one group: stacked cards, a card and its notice */
export const ITEM_GAP = SPACING_TY
/** Between separate cards or fields */
export const BLOCK_GAP = SPACING
/** Between groups, and from the last field to its button */
export const GROUP_GAP = SPACING_LG
/** Between a section heading and its card */
export const SECTION_HEADING_GAP = SPACING_TY
/** Between a field and its label or hint */
export const FIELD_LABEL_GAP = 6
/** Between buttons side by side */
export const BUTTONS_ROW_GAP = SPACING_TY
/** Between full-width buttons stacked on top of each other */
export const BUTTONS_STACK_GAP = SPACING_SM
/** Between an icon and the label in a button */
export const BUTTON_ICON_GAP = SPACING_TY
/** Content padding inside a bottom sheet's rim: the last 50 button is concentric with its 38 */
export const SHEET_PADDING = SPACING_SM

// In sync with the `min-width` in `web/style.css`
const WEB_DEVICE_WIDTH = 600
export const DEVICE_WIDTH = isWeb ? WEB_DEVICE_WIDTH : Dimensions.get('window').width
// In sync with the `min-height` in `web/style.css`
const WEB_DEVICE_HEIGHT = 600
export const DEVICE_HEIGHT = isWeb ? WEB_DEVICE_HEIGHT : Dimensions.get('window').height

export const IS_SCREEN_SIZE_L = !isWeb && DEVICE_WIDTH >= 768
export const IS_SCREEN_SIZE_S = !isWeb && (DEVICE_HEIGHT <= 670 || DEVICE_WIDTH <= 370)

const spacings: Style = {
  mb0: { marginBottom: 0 },
  mbMi: { marginBottom: SPACING_MI },
  mbTy: { marginBottom: SPACING_TY },
  mbSm: { marginBottom: SPACING_SM },
  mb: { marginBottom: SPACING },
  mbMd: { marginBottom: SPACING_MD },
  mbLg: { marginBottom: SPACING_LG },
  mbXl: { marginBottom: SPACING_XL },
  mb2Xl: { marginBottom: SPACING_2XL },
  mb3Xl: { marginBottom: SPACING_3XL },
  mb4Xl: { marginBottom: SPACING_4XL },

  mt0: { marginTop: 0 },
  mtMi: { marginTop: SPACING_MI },
  mtTy: { marginTop: SPACING_TY },
  mtSm: { marginTop: SPACING_SM },
  mt: { marginTop: SPACING },
  mtMd: { marginTop: SPACING_MD },
  mtLg: { marginTop: SPACING_LG },
  mtXl: { marginTop: SPACING_XL },
  mt2Xl: { marginTop: SPACING_2XL },
  mt3Xl: { marginTop: SPACING_3XL },
  mt4Xl: { marginTop: SPACING_4XL },

  ml0: { marginLeft: 0 },
  mlMi: { marginLeft: SPACING_MI },
  mlTy: { marginLeft: SPACING_TY },
  mlSm: { marginLeft: SPACING_SM },
  ml: { marginLeft: SPACING },
  mlMd: { marginLeft: SPACING_MD },
  mlLg: { marginLeft: SPACING_LG },
  mlXl: { marginLeft: SPACING_XL },
  ml2Xl: { marginLeft: SPACING_2XL },
  ml3Xl: { marginLeft: SPACING_3XL },
  ml4Xl: { marginLeft: SPACING_4XL },

  mr0: { marginRight: 0 },
  mrMi: { marginRight: SPACING_MI },
  mrTy: { marginRight: SPACING_TY },
  mrSm: { marginRight: SPACING_SM },
  mr: { marginRight: SPACING },
  mrMd: { marginRight: SPACING_MD },
  mrLg: { marginRight: SPACING_LG },
  mrXl: { marginRight: SPACING_XL },
  mr2Xl: { marginRight: SPACING_2XL },
  mr3Xl: { marginRight: SPACING_3XL },
  mr4Xl: { marginRight: SPACING_4XL },

  mv0: { marginVertical: 0 },
  mvMi: { marginVertical: SPACING_MI },
  mvTy: { marginVertical: SPACING_TY },
  mvSm: { marginVertical: SPACING_SM },
  mv: { marginVertical: SPACING },
  mvMd: { marginVertical: SPACING_MD },
  mvLg: { marginVertical: SPACING_LG },
  mvXl: { marginVertical: SPACING_XL },
  mv2Xl: { marginVertical: SPACING_2XL },
  mv3Xl: { marginVertical: SPACING_3XL },
  mv4Xl: { marginVertical: SPACING_4XL },

  mh0: { marginHorizontal: 0 },
  mhMi: { marginHorizontal: SPACING_MI },
  mhTy: { marginHorizontal: SPACING_TY },
  mhSm: { marginHorizontal: SPACING_SM },
  mh: { marginHorizontal: SPACING },
  mhMd: { marginHorizontal: SPACING_MD },
  mhLg: { marginHorizontal: SPACING_LG },
  mhXl: { marginHorizontal: SPACING_XL },
  mh2Xl: { marginHorizontal: SPACING_2XL },
  mh3Xl: { marginHorizontal: SPACING_3XL },
  mh4Xl: { marginHorizontal: SPACING_4XL },

  pb0: { paddingBottom: 0 },
  pbMi: { paddingBottom: SPACING_MI },
  pbTy: { paddingBottom: SPACING_TY },
  pbSm: { paddingBottom: SPACING_SM },
  pb: { paddingBottom: SPACING },
  pbMd: { paddingBottom: SPACING_MD },
  pbLg: { paddingBottom: SPACING_LG },
  pbXl: { paddingBottom: SPACING_XL },
  pb2Xl: { paddingBottom: SPACING_2XL },
  pb3Xl: { paddingBottom: SPACING_3XL },
  pb4Xl: { paddingBottom: SPACING_4XL },

  pt0: { paddingTop: 0 },
  ptMi: { paddingTop: SPACING_MI },
  ptTy: { paddingTop: SPACING_TY },
  ptSm: { paddingTop: SPACING_SM },
  pt: { paddingTop: SPACING },
  ptMd: { paddingTop: SPACING_MD },
  ptLg: { paddingTop: SPACING_LG },
  ptXl: { paddingTop: SPACING_XL },
  pt2Xl: { paddingTop: SPACING_2XL },
  pt3Xl: { paddingTop: SPACING_3XL },
  pt4Xl: { paddingTop: SPACING_4XL },

  pl0: { paddingLeft: 0 },
  plMi: { paddingLeft: SPACING_MI },
  plTy: { paddingLeft: SPACING_TY },
  plSm: { paddingLeft: SPACING_SM },
  pl: { paddingLeft: SPACING },
  plMd: { paddingLeft: SPACING_MD },
  plLg: { paddingLeft: SPACING_LG },
  plXl: { paddingLeft: SPACING_XL },
  pl2Xl: { paddingLeft: SPACING_2XL },
  pl3Xl: { paddingLeft: SPACING_3XL },
  pl4Xl: { paddingLeft: SPACING_4XL },

  pr0: { paddingRight: 0 },
  prMi: { paddingRight: SPACING_MI },
  prTy: { paddingRight: SPACING_TY },
  prSm: { paddingRight: SPACING_SM },
  pr: { paddingRight: SPACING },
  prMd: { paddingRight: SPACING_MD },
  prLg: { paddingRight: SPACING_LG },
  prXl: { paddingRight: SPACING_XL },
  pr2Xl: { paddingRight: SPACING_2XL },
  pr3Xl: { paddingRight: SPACING_3XL },
  pr4Xl: { paddingRight: SPACING_4XL },

  pv0: { paddingVertical: 0 },
  pvMi: { paddingVertical: SPACING_MI },
  pvTy: { paddingVertical: SPACING_TY },
  pvSm: { paddingVertical: SPACING_SM },
  pv: { paddingVertical: SPACING },
  pvMd: { paddingVertical: SPACING_MD },
  pvLg: { paddingVertical: SPACING_LG },
  pvXl: { paddingVertical: SPACING_XL },
  pv2Xl: { paddingVertical: SPACING_2XL },
  pv3Xl: { paddingVertical: SPACING_3XL },
  pv4Xl: { paddingVertical: SPACING_4XL },

  ph0: { paddingHorizontal: 0 },
  phMi: { paddingHorizontal: SPACING_MI },
  phTy: { paddingHorizontal: SPACING_TY },
  phSm: { paddingHorizontal: SPACING_SM },
  ph: { paddingHorizontal: SPACING },
  phMd: { paddingHorizontal: SPACING_MD },
  phLg: { paddingHorizontal: SPACING_LG },
  phXl: { paddingHorizontal: SPACING_XL },
  ph2Xl: { paddingHorizontal: SPACING_2XL },
  ph3Xl: { paddingHorizontal: SPACING_3XL },
  ph4Xl: { paddingHorizontal: SPACING_4XL }
}

// Spreading `StyleSheet.create` styles into another `style` object is not
// supported by react-native-web (styles are missing in the final object)
// {@link https://github.com/necolas/react-native-web/issues/1377}
export default isWeb ? spacings : StyleSheet.create<Style>(spacings)
