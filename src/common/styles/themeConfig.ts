import { ColorValue } from 'react-native'

import { ACCENT_PRIMITIVES, FEEDBACK_PRIMITIVES, NEUTRAL_PRIMITIVES } from './theme/primitives'
import { THEME_TYPES, ThemeType } from './theme/types'
import { hexToRgba } from './utils/common'

/**
 * Theme color configuration for the application.
 *
 * To determine the color of an element:
 * 1. Identify the color in Figma (e.g., "grey/300 bg 1")
 * 2. Map design color to theme prefix (grey → neutral, purple → primaryAccent, etc.)
 * 3. Find the semantic token in this object (prefer over primitives) (e.g., primaryBackground)
 * 4. Fall back to primitives if no semantic token exists
 */
const ThemeColors = {
  ...NEUTRAL_PRIMITIVES,
  ...ACCENT_PRIMITIVES,
  ...FEEDBACK_PRIMITIVES,
  // --- Background tokens ---
  /**
   * The one page background of every screen (and the extension tab card). Cards on it are
   * `primaryBackground`, and what sits inside a card is one step off it (`fill`, `secondaryBackground`)
   */
  pageBackground: {
    [THEME_TYPES.LIGHT]: '#F9FAFB',
    [THEME_TYPES.DARK]: '#000000'
  },
  primaryBackground: NEUTRAL_PRIMITIVES.neutral300,
  secondaryBackground: NEUTRAL_PRIMITIVES.neutral100,
  tertiaryBackground: NEUTRAL_PRIMITIVES.neutral400,
  /** "bg 3, hover, stroke" in Figma */
  hoverBackground: NEUTRAL_PRIMITIVES.neutral500,
  // --- Text tokens ---
  primaryText: NEUTRAL_PRIMITIVES.neutral900,
  secondaryText: NEUTRAL_PRIMITIVES.neutral700,
  tertiaryText: {
    [THEME_TYPES.LIGHT]: '#6B717A',
    [THEME_TYPES.DARK]: NEUTRAL_PRIMITIVES.neutral600[THEME_TYPES.DARK]
  },
  // --- Border tokens ---
  primaryBorder: NEUTRAL_PRIMITIVES.neutral100,
  secondaryBorder: NEUTRAL_PRIMITIVES.neutral300,
  /** Borders that must stand out: fields, checkboxes, outlined badges */
  tertiaryBorder: NEUTRAL_PRIMITIVES.neutral600,
  // --- Icon tokens ---
  iconPrimary: NEUTRAL_PRIMITIVES.neutral700,
  /** Muted icons and illustration strokes */
  iconTertiary: NEUTRAL_PRIMITIVES.neutral600,
  /**
   * @deprecated
   */
  iconSecondary: NEUTRAL_PRIMITIVES.neutral700,
  // --- Accent tokens ---
  /**
   * @deprecated - please use primaryAccent
   */
  primary: ACCENT_PRIMITIVES.primaryAccent300,
  /** The action colour: primary buttons, selected states, accent text */
  primaryAccent: {
    [THEME_TYPES.LIGHT]: '#2A1866',
    [THEME_TYPES.DARK]: '#E2D7FF'
  },
  primaryAccentHovered: {
    [THEME_TYPES.LIGHT]: '#443478',
    [THEME_TYPES.DARK]: '#D0C6EB'
  },
  secondaryAccent: ACCENT_PRIMITIVES.secondaryAccent500,
  secondaryAccentHovered: ACCENT_PRIMITIVES.secondaryAccent400,
  // --- Feedback tokens ---
  infoText: FEEDBACK_PRIMITIVES.info300,
  infoDecorative: FEEDBACK_PRIMITIVES.info300,
  infoBackground: FEEDBACK_PRIMITIVES.info100,
  successText: {
    [THEME_TYPES.LIGHT]: '#1F7A36',
    [THEME_TYPES.DARK]: '#30D158'
  },
  successDecorative: {
    [THEME_TYPES.LIGHT]: '#1F7A36',
    [THEME_TYPES.DARK]: '#30D158'
  },
  successBackground: FEEDBACK_PRIMITIVES.success100,
  warningText: {
    [THEME_TYPES.LIGHT]: '#A35600',
    [THEME_TYPES.DARK]: FEEDBACK_PRIMITIVES.warning400[THEME_TYPES.DARK]
  },
  warningDecorative: {
    [THEME_TYPES.LIGHT]: '#A35600',
    [THEME_TYPES.DARK]: FEEDBACK_PRIMITIVES.warning300[THEME_TYPES.DARK]
  },
  warningBackground: FEEDBACK_PRIMITIVES.warning100,
  warningDecorative2: {
    [THEME_TYPES.DARK]: '#FBBA27',
    [THEME_TYPES.LIGHT]: '#FBBA27'
  },
  errorText: {
    [THEME_TYPES.LIGHT]: '#C4213A',
    [THEME_TYPES.DARK]: FEEDBACK_PRIMITIVES.error300[THEME_TYPES.DARK]
  },
  /** Red icons and borders */
  errorDecorative: {
    [THEME_TYPES.LIGHT]: '#D70015',
    [THEME_TYPES.DARK]: FEEDBACK_PRIMITIVES.error300[THEME_TYPES.DARK]
  },
  /** Solid red behind white text (filled destructive buttons), the same in both themes */
  errorFill: {
    [THEME_TYPES.LIGHT]: '#D70015',
    [THEME_TYPES.DARK]: '#D70015'
  },
  errorBackground: FEEDBACK_PRIMITIVES.error100,
  /** Solid green behind white marks (the circle of a success toast), the same in both themes */
  successFill: {
    [THEME_TYPES.LIGHT]: '#1F7A36',
    [THEME_TYPES.DARK]: '#1F7A36'
  },
  /** White marks and text on a solid status fill (`successFill`, `errorFill`), in both themes */
  onStatusFill: {
    [THEME_TYPES.LIGHT]: '#FFFFFF',
    [THEME_TYPES.DARK]: '#FFFFFF'
  },
  // --- Privacy Pools tokens ---
  privacyPoolsText: {
    [THEME_TYPES.LIGHT]: '#B34205',
    [THEME_TYPES.DARK]: '#FF955C'
  },
  privacyPoolsBackground: {
    [THEME_TYPES.LIGHT]: '#FFF0E8',
    [THEME_TYPES.DARK]: '#402517'
  },
  // --- Other tokens ---
  backdrop: {
    [THEME_TYPES.LIGHT]: hexToRgba('#2C2F33', 0.8),
    [THEME_TYPES.DARK]: hexToRgba('#000000', 0.55)
  },
  /** The tone of every coloured shadow, mixed in at the strength each shadow needs */
  shadowTone: {
    [THEME_TYPES.LIGHT]: '#2A1866',
    [THEME_TYPES.DARK]: '#000000'
  },
  /** The hairline ring around a floating surface, drawn as a shadow so it follows the corners */
  ring: {
    [THEME_TYPES.LIGHT]: 'rgba(13, 14, 15, 0.1)',
    [THEME_TYPES.DARK]: 'rgba(255, 255, 255, 0.08)'
  },
  shadowPrimary: {
    [THEME_TYPES.LIGHT]: '#2F343D',
    [THEME_TYPES.DARK]: '#101114'
  },
  /** Text links. Light reads the action accent; the bright brand purple is never body text */
  linkText: {
    [THEME_TYPES.LIGHT]: '#2A1866',
    [THEME_TYPES.DARK]: '#B39BFF'
  },
  // --- Redesign tokens ---
  // Named after the redesign canvas tokens (palette in the ambire-design skill). Tokens the
  // redesign hasn't reached yet hold today's closest value until their values land here.
  /** The bright brand purple, for the logo and rare highlights only. Never a button or a fill */
  brand: ACCENT_PRIMITIVES.primaryAccent300,
  /** Text and icons on a `primaryAccent` fill (primary buttons, selected chips) */
  onAccent: {
    [THEME_TYPES.LIGHT]: '#FFFFFF',
    [THEME_TYPES.DARK]: '#150D2E'
  },
  /** Background of selected rows, marker circles and accent info cards */
  accentTint: {
    [THEME_TYPES.LIGHT]: '#E5E0F3',
    [THEME_TYPES.DARK]: '#2E2547'
  },
  /** Outline of an accent container (a group card, a callout). Selected states use `primaryAccent` */
  accentBorder: {
    [THEME_TYPES.LIGHT]: 'rgba(42, 24, 102, 0.4)',
    [THEME_TYPES.DARK]: 'rgba(226, 215, 255, 0.45)'
  },
  /** Faint outline of a `brandBackground` group card */
  accentBorderSoft: {
    [THEME_TYPES.LIGHT]: 'rgba(42, 24, 102, 0.14)',
    [THEME_TYPES.DARK]: 'rgba(226, 215, 255, 0.14)'
  },
  /** Flat brand background of entry screens, header cards and accent group cards */
  brandBackground: {
    [THEME_TYPES.LIGHT]: '#EBE3FF',
    [THEME_TYPES.DARK]: '#150D2E'
  },
  /** A row card among the dashboard's bare rows, like Gas Tank above the tokens */
  rowCardBackground: {
    [THEME_TYPES.LIGHT]: '#F9F8FE',
    [THEME_TYPES.DARK]: 'rgba(226, 215, 255, 0.07)'
  },
  /**
   * Grey buttons and the round X / back / edit buttons. See-through (iOS tertiarySystemFill), so
   * it stays one step darker than any surface it sits on, white or grey
   */
  fill: {
    [THEME_TYPES.LIGHT]: 'rgba(118, 118, 128, 0.12)',
    [THEME_TYPES.DARK]: 'rgba(118, 118, 128, 0.24)'
  },
  /** Destructive buttons that aren't the primary action (Cancel in a request), with `errorText` text */
  dangerSoft: {
    [THEME_TYPES.LIGHT]: 'rgba(215, 0, 21, 0.1)',
    [THEME_TYPES.DARK]: 'rgba(255, 112, 137, 0.16)'
  },
  /** `dangerSoft` on hover */
  dangerSoftHovered: {
    [THEME_TYPES.LIGHT]: 'rgba(215, 0, 21, 0.16)',
    [THEME_TYPES.DARK]: 'rgba(255, 112, 137, 0.24)'
  },
  /** `fill` on hover (iOS systemFill) */
  fillHovered: {
    [THEME_TYPES.LIGHT]: 'rgba(118, 118, 128, 0.2)',
    [THEME_TYPES.DARK]: 'rgba(118, 118, 128, 0.36)'
  },
  /** Cards inside a sheet */
  fill2: NEUTRAL_PRIMITIVES.neutral100,
  /** Outline of a text field or select */
  fieldBorder: {
    [THEME_TYPES.LIGHT]: '#D0D5DD',
    [THEME_TYPES.DARK]: '#48484A'
  },
  /** Hairlines between rows */
  separator: {
    [THEME_TYPES.LIGHT]: 'rgba(13, 14, 15, 0.08)',
    [THEME_TYPES.DARK]: 'rgba(84, 84, 88, 0.6)'
  },
  /** A 1px ring around a small shape on the screen background, like the receive screen's networks. Cards have no outline */
  cardBorder: {
    [THEME_TYPES.LIGHT]: '#E3E6EB',
    [THEME_TYPES.DARK]: '#38383A'
  },
  /** The faintest icons: a row's chevron and open-link glyph */
  iconQuaternary: {
    [THEME_TYPES.LIGHT]: '#A0A6AF',
    [THEME_TYPES.DARK]: '#80868F'
  },
  /** Secondary label under a sheet title or a row title */
  label2: NEUTRAL_PRIMITIVES.neutral700,
  /** Switch track when on, the iOS green */
  switchOn: {
    [THEME_TYPES.LIGHT]: '#34C759',
    [THEME_TYPES.DARK]: '#30D158'
  },
  /** Switch track when off, see-through like the iOS one */
  switchOff: {
    [THEME_TYPES.LIGHT]: 'rgba(120, 120, 128, 0.16)',
    [THEME_TYPES.DARK]: 'rgba(120, 120, 128, 0.32)'
  },
  /** The switch knob, white in both themes like iOS. Draw an icon on it in `surfaceInverse` */
  switchKnob: {
    [THEME_TYPES.LIGHT]: '#FFFFFF',
    [THEME_TYPES.DARK]: '#FFFFFF'
  },
  /** The handle at the top of a bottom sheet */
  grabber: NEUTRAL_PRIMITIVES.neutral600,
  /** A dark surface that stays dark in both themes (hardware wallet tiles, the dashboard overview) */
  surfaceInverse: {
    [THEME_TYPES.LIGHT]: '#0D0E0F',
    [THEME_TYPES.DARK]: '#0D0E0F'
  },
  /** Text, icons and outlines on `surfaceInverse` */
  onInverse: {
    [THEME_TYPES.LIGHT]: '#FFFFFF',
    [THEME_TYPES.DARK]: '#FFFFFF'
  }
} as const

type ThemeProps = {
  [key in keyof typeof ThemeColors]: ColorValue
}

// Backwards compatibility
export type { ThemeType, ThemeProps }
export { THEME_TYPES }

export default ThemeColors
