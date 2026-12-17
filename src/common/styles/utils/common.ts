import { ColorValue, StyleSheet, ViewStyle } from 'react-native'

import { isMobile, isWeb } from '@common/config/env'
// Type-only import, so this doesn't create a runtime cycle with `themeConfig`,
// which imports `hexToRgba` from here.
import type { ThemeProps } from '@common/styles/themeConfig'

interface Styles {
  shadowPrimary: ViewStyle
  shadowSecondary: ViewStyle
  shadowTertiary: ViewStyle
  borderRadiusPrimary: ViewStyle
  borderRadiusSecondary: ViewStyle
  borderRadiusTertiary: ViewStyle
  hidden: ViewStyle
  fullWidth: ViewStyle
  visibilityHidden: ViewStyle
}

/** @deprecated Use a radius by role: `BORDER_RADIUS_CARD`, `BORDER_RADIUS_INNER_CARD`, `getPillRadius`… */
export const BORDER_RADIUS_PRIMARY = 16
/** @deprecated Use a radius by role: `BORDER_RADIUS_CARD`, `BORDER_RADIUS_INNER_CARD`, `getPillRadius`… */
export const BORDER_RADIUS_SECONDARY = 12
/** @deprecated Use a radius by role: `BORDER_RADIUS_CARD`, `BORDER_RADIUS_INNER_CARD`, `getPillRadius`… */
export const BORDER_RADIUS_TERTIARY = 2
// Radii by role. Corners are concentric: a shape in a container's corner has the
// container's radius minus the gap between them (outer = inner + gap).
/** Top corners of a bottom sheet: a 50 button's 25 plus the 13 between it and the sheet's edge */
export const BORDER_RADIUS_SHEET = 38
/** The extension tab's card: the dashboard header's 34 plus the 12 between them */
export const BORDER_RADIUS_TAB_CARD = 46
/** A card on a screen: a grouped list, or a card holding a card, row or pill in a corner */
export const BORDER_RADIUS_CARD = 24
/** A card inside a card, 8 in from its edges (24 − 8) */
export const BORDER_RADIUS_INNER_CARD = 16
/** A card that holds only text or a picture, nothing round in its corners: a tooltip, a QR code */
export const BORDER_RADIUS_PLAIN_CARD = 16
/** An inline notice (`Alert`) on a screen */
export const BORDER_RADIUS_NOTICE = 18
/** Pill shape (buttons, fields, badges): half the element's height */
export const getPillRadius = (height: number) => height / 2
/** Pill shape for an element whose height follows its content: the corners clamp to half of it */
export const FLEXIBLE_PILL_RADIUS = 999
/** Radius of a shape sitting `gap` in from the corner of a container with `containerRadius` */
export const getConcentricRadius = (containerRadius: number, gap: number) =>
  Math.max(containerRadius - gap, 0)
/** App and protocol icons and Settings-style glyph tiles: a rounded square at 28% of the size */
export const getIconTileRadius = (size: number) => Math.round(size * 0.28)
/**
 * Opacity of the theme's `backdrop` behind a popover (a tooltip or a menu). The theme's
 * backdrop is for sheets, so a popover dims the screen only slightly.
 */
export const POPOVER_BACKDROP_OPACITY = 0.45

const commonStyles: Styles & StyleSheet.NamedStyles<any> = {
  shadowPrimary: {
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowOffset: {
      width: 0,
      height: 5
    },
    shadowRadius: 10,
    elevation: 9
  },
  shadowSecondary: {
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 3
    },
    shadowOpacity: 0.29,
    shadowRadius: 4.65,
    elevation: 7
  },
  shadowTertiary: {
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 1,
    shadowRadius: 24,
    elevation: 12
  },
  borderRadiusPrimary: {
    borderRadius: BORDER_RADIUS_PRIMARY
  },
  borderRadiusSecondary: {
    borderRadius: BORDER_RADIUS_SECONDARY
  },
  borderRadiusTertiary: {
    borderRadius: BORDER_RADIUS_TERTIARY
  },
  hidden: {
    overflow: 'hidden'
  },
  fullWidth: {
    width: '100%'
  },
  visibilityHidden: {
    opacity: 0
  }
}

// Spreading `StyleSheet.create` styles into another `style` object is not
// supported by react-native-web (styles are missing in the final object)
// {@link https://github.com/necolas/react-native-web/issues/1377}
export default isWeb ? commonStyles : StyleSheet.create<Styles>(commonStyles)

// On mobile a drop shadow doesn't separate a floating menu from the dark
// background behind it, so outline dropdowns with the accent border instead.
export const getDropdownBorderStyle = (theme: ThemeProps): ViewStyle =>
  isMobile ? { borderWidth: 1, borderColor: theme.accentBorder } : {}

export function hexToRgba(hex: string | ColorValue, opacity = 1) {
  let formattedHex = String(hex)
  // Remove the hash if present
  formattedHex = formattedHex.replace(/^#/, '')

  // Handle shorthand hex (e.g., #fff)
  if (formattedHex.length === 3) {
    formattedHex = formattedHex
      .split('')
      .map((char) => char + char)
      .join('')
  }

  // Parse the hex values
  const r = parseInt(formattedHex.substring(0, 2), 16)
  const g = parseInt(formattedHex.substring(2, 4), 16)
  const b = parseInt(formattedHex.substring(4, 6), 16)

  // Clamp opacity between 0 and 1
  opacity = Math.max(0, Math.min(1, opacity))

  // Return rgba string
  return `rgba(${r}, ${g}, ${b}, ${opacity})`
}
