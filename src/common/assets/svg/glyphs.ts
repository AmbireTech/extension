/**
 * The shared glyphs of the design (the IconTable on the design canvas), each drawn once on a
 * 24 grid unless its comment names another. Icons copy these paths and never redraw them, so a check or a chevron looks the
 * same everywhere.
 */

import type { NumberProp } from 'react-native-svg'

/** The one line width of every glyph on its 24 grid; it scales with the icon, like a letter */
export const GLYPH_STROKE_WIDTH = 5 / 3
/**
 * The thinnest and the thickest line, in points, that an icon is drawn with: a small icon does
 * not turn hairline and a big one does not turn bold next to the text around it
 */
export const MIN_GLYPH_LINE = 1.4
export const MAX_GLYPH_LINE = 2.5

/**
 * The line width of an icon drawn in a `viewBoxSize` box (its longer side): `GLYPH_STROKE_WIDTH`
 * on the 24 grid, so it grows with the icon, but kept between `MIN_GLYPH_LINE` and
 * `MAX_GLYPH_LINE` once the box is drawn `drawnSize` points big
 */
export const getGlyphStrokeWidth = (viewBoxSize: number, drawnSize?: NumberProp) => {
  const gridStrokeWidth = (GLYPH_STROKE_WIDTH * viewBoxSize) / 24
  const pointsPerUnit = Number(drawnSize) / viewBoxSize
  // A size in percent or none at all: the plain grid width
  if (!Number.isFinite(pointsPerUnit) || pointsPerUnit <= 0) {
    return Number(gridStrokeWidth.toFixed(3))
  }

  const line = Math.min(Math.max(gridStrokeWidth * pointsPerUnit, MIN_GLYPH_LINE), MAX_GLYPH_LINE)
  return Number((line / pointsPerUnit).toFixed(3))
}

export const CHECK_PATH = 'm5 12.5 4.5 4.5L19 7.5'
export const CHEVRON_RIGHT_PATH = 'm9 6 6 6-6 6'
export const CHEVRON_LEFT_PATH = 'm15 6-6 6 6 6'
export const CHEVRON_DOWN_PATH = 'm6 9 6 6 6-6'
/** The ⌄ turned over */
export const CHEVRON_UP_PATH = 'm6 15 6-6 6 6'
export const CLOSE_PATH = 'M6 6l12 12M18 6 6 18'

/**
 * The 24 grid cropped to the glyph plus 1 around it, which holds half its line, so an icon fills
 * the box its callers give it, as the older, tightly drawn icons did
 */
export const HORIZONTAL_CHEVRON_VIEW_BOX = '8 5 8 14'
export const VERTICAL_CHEVRON_VIEW_BOX = '5 8 14 8'
export const CLOSE_VIEW_BOX = '5 5 14 14'

/**
 * The line width of a glyph drawn in one of the cropped view boxes above, whose longer side, 14
 * of the 24 grid, is drawn `drawnSize` points big
 */
export const getCroppedGlyphStrokeWidth = (drawnSize?: NumberProp) =>
  getGlyphStrokeWidth(24, (Number(drawnSize) * 24) / 14)

/**
 * Places a glyph inside a shape (a circle, a shield) at 2/3 of the shape's outer size, like the
 * 16 check in a 24 circle. Inside the transform the glyph is on its 24 grid, so its line is
 * `GLYPH_STROKE_WIDTH` on a filled shape and the shape's own line ÷ `scale` on an outline one.
 */
export const getContainedGlyphTransform = (cx: number, cy: number, outerSize: number) => {
  const scale = (outerSize * 2) / 3 / 24
  const round = (value: number) => Number(value.toFixed(3))
  return {
    transform: `translate(${round(cx - 12 * scale)} ${round(cy - 12 * scale)}) scale(${round(scale)})`,
    scale
  }
}

// Drawings shared by more than one icon, on the 24 grid with the glyph line, so icons that mean
// the same thing look the same

/** The one circle of every round icon */
export const CIRCLE_PATH = 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18'
/** A dot at `x`, `y`: a line of no length, drawn round by its round cap */
export const dotPath = (x: number, y: number) => `M${x} ${y}h.01`
/** Clock hands at twelve and three */
export const CLOCK_HANDS_PATH = 'M12 7.5V12h3.5'
/** A clock with its hands at twelve and three */
export const CLOCK_PATH = `${CIRCLE_PATH}${CLOCK_HANDS_PATH}`
/** The "off" slash of every crossed-out icon; `SlashedGlyph` draws it with a gap around it */
export const SLASH_PATH = 'M4 4l16 16'
/** An exclamation mark, for warnings and errors */
export const EXCLAMATION_PATH = `M12 8v5${dotPath(12, 16.5)}`
/** The "i" of info: `EXCLAMATION_PATH` turned over */
export const INFO_MARK_PATH = `M12 16v-5${dotPath(12, 7.5)}`
/** A plus */
export const PLUS_PATH = 'M12 5v14M5 12h14'
/** The small plus that turns an icon into "add one", centred on `cx`, `cy` */
export const badgePlusPath = (cx: number, cy: number) => `M${cx} ${cy - 3}v6M${cx - 3} ${cy}h6`
/** The small plus in the top-right corner, where icons leave room for it */
export const CORNER_BADGE_PLUS_PATH = badgePlusPath(18.5, 5.5)
/** A key, its ring at the bottom left */
export const KEY_PATH =
  'M4 15.5a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0-9 0M11.7 12.3 19 5M16.5 7.5 19 10M19 5l2 2'
/** A box open at the top, for things going in or out of it */
export const OPEN_BOX_PATH =
  'M8 9H7a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1'
/** The ↗ arrow, centred; its head is about half its shaft, so it doesn't look heavier than → */
export const ARROW_UP_RIGHT_PATH = 'M7.5 16.5l9-9M10 7.5h6.5V14'
/** An open eye */
export const EYE_PATH =
  'M2.5 12C4.5 7.5 8 5 12 5s7.5 2.5 9.5 7c-2 4.5-5.5 7-9.5 7s-7.5-2.5-9.5-7ZM9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0'
/** The one shield of every shield icon (security, privacy, keys, recovery phrases) */
export const SHIELD_PATH =
  'M10.9 3.45a3 3 0 0 1 2.2 0l5.2 2.1A2 2 0 0 1 19.5 7.4v4.1c0 4.6-3.2 8.4-7.5 9.5-4.3-1.1-7.5-4.9-7.5-9.5V7.4a2 2 0 0 1 1.2-1.85l5.2-2.1Z'
/** `SHIELD_PATH` open at its top-right corner, to make room for a badge such as a plus */
export const SHIELD_OPEN_TOP_RIGHT_PATH =
  'M13.1 3.45a3 3 0 0 0-2.2 0L5.7 5.55A2 2 0 0 0 4.5 7.4v4.1c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5v-.5'
/** A shield with a crossed-out eye, for privacy */
export const PRIVACY_SHIELD_PATH = `${SHIELD_PATH}M8 12.5c1-1.7 2.4-2.5 4-2.5s3 .8 4 2.5c-1 1.7-2.4 2.5-4 2.5s-3-.8-4-2.5ZM9 9l6 7`
/** Two coins, one in front of the other */
export const COINS_PATH =
  'M9.5 8a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13M8.14 8.14A6.5 6.5 0 1 1 15.86 15.86'
/** A dollar sign */
export const DOLLAR_PATH =
  'M12 3v18M16.5 7.5C16 6 14.3 5 12 5 9.4 5 7.5 6.3 7.5 8.25S9.4 11.2 12 12s4.5 1.8 4.5 3.75S14.6 19 12 19c-2.3 0-4-1-4.5-2.5'
/** A closed padlock with a keyhole dot */
export const LOCK_PATH =
  'M7 10.5h10a2 2 0 0 1 2 2V19a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-6.5a2 2 0 0 1 2-2ZM8 10.5v-3a4 4 0 0 1 8 0v3M12 15.75h.01'
/** An arrow down into an open tray, for money coming in */
export const TRAY_ARROW_DOWN_PATH =
  'M12 3v12M8.5 11.5l3.5 3.5 3.5-3.5M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4'
/** A fuel pump, for Gas Tank and fees */
export const FUEL_PUMP_PATH =
  'M5 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h14M15 10h1.5a2 2 0 0 1 2 2v4.5a1.25 1.25 0 0 0 2.5 0V8l-3-3M8 8h4'
/** One person, head and shoulders, on the left of the grid so a badge or a second person fits */
export const PERSON_PATH =
  'M5.5 8.5a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0M3.5 19.5c1-2.9 3-4.5 5.5-4.5s4.5 1.6 5.5 4.5'
/** The person with a plus, for adding accounts */
export const PERSON_PLUS_PATH = `${PERSON_PATH}${badgePlusPath(18.5, 10)}`
/** The person with a second one behind, for people and the public accounts */
export const PEOPLE_PATH = `${PERSON_PATH}M15 5.1a3.5 3.5 0 0 1 0 6.8M17 15.4c1.6.7 2.8 2 3.5 4.1`
/** Three lines of words inside a shield, for recovery phrases */
export const RECOVERY_PHRASE_WORDS_PATH = 'M8.5 9.5h7M8.5 12.5h7M8.5 15.5h4.5'
/** An arrow leaving a door, for logging out and taking funds back out */
export const DOOR_ARROW_OUT_PATH =
  'M14 4H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7M10 12h11M17.5 8.5 21 12l-3.5 3.5'
/** An arrow down into a box open at the top, for importing */
export const BOX_ARROW_DOWN_PATH = `${OPEN_BOX_PATH}M12 3v12M8.5 11.5l3.5 3.5 3.5-3.5`
/** An arrow up out of a box open at the top, for exporting */
export const BOX_ARROW_UP_PATH = `${OPEN_BOX_PATH}M12 14V3M8.5 6.5 12 3l3.5 3.5`
/** A circle arrow turning anticlockwise, open at the top left, for retrying and going back */
export const COUNTERCLOCKWISE_ARROW_PATH = 'M4.5 12a7.5 7.5 0 1 0 2.2-5.3M6.7 2.7v4h4'
/** `COUNTERCLOCKWISE_ARROW_PATH` mirrored: turning clockwise, open at the top right, for refreshing */
export const CLOCKWISE_ARROW_PATH = 'M19.5 12a7.5 7.5 0 1 1-2.2-5.3M17.3 2.7v4h-4'
/** The set's straight arrow, pointing right */
export const ARROW_RIGHT_PATH = 'M5 12h14M13 6l6 6-6 6'
/** The side panel of the side panel icons: the right third of their frame */
export const SIDE_PANEL_PATH =
  'M14 5H17C18.8856 5 19.8284 5 20.4142 5.58579C21 6.17157 21 7.11438 21 9V15C21 16.8856 21 17.8284 20.4142 18.4142C19.8284 19 18.8856 19 17 19H14V5Z'
/** A five-pointed star with round corners, on a 20 grid */
export const STAR_PATH =
  'M10 2.417c.022 0 .043.006.06.016.015.01.037.028.058.07l1.934 3.964c.231.474.675.819 1.204.907l4.203.699c.043.007.09.036.114.114a.2.2 0 0 1-.043.203l-3.008 3.15a1.708 1.708 0 0 0-.448 1.432l.663 4.397c.013.09-.023.152-.069.187a.125.125 0 0 1-.06.027.099.099 0 0 1-.059-.015l-3.794-2.018a1.605 1.605 0 0 0-1.51 0L5.45 17.568a.099.099 0 0 1-.06.015.124.124 0 0 1-.06-.027c-.046-.035-.081-.097-.068-.187l.663-4.397a1.708 1.708 0 0 0-.448-1.432L2.47 8.39a.2.2 0 0 1-.043-.203c.025-.078.071-.107.114-.114l4.203-.7c.53-.087.972-.432 1.203-.906L9.88 2.503a.158.158 0 0 1 .058-.07.117.117 0 0 1 .06-.016Z'
/** The left and right pieces of the Ambire flame */
export const AMBIRE_FLAME_SIDES_PATH =
  'M9.563 4.575a.25.25 0 0 1 .444.22L8.784 8.302l.714 1.387-1.62 2.193-1.266.703a.251.251 0 0 1-.344-.106l-.766-1.532a.25.25 0 0 1 .015-.249l4.045-6.123ZM15.783 9.171a.25.25 0 0 1 .282.138l2.624 5.576a.25.25 0 0 1-.053.286l-6.997 6.778a.25.25 0 0 1-.424-.18v-4.604l1.262-2.934 3.111-2.956v-1.86a.25.25 0 0 1 .195-.244Z'
/** The middle piece of the Ambire flame, drawn with a 0.5 line as well as filled */
export const AMBIRE_FLAME_MIDDLE_PATH =
  'm11.465 7.447.033-5.467 2.92 7.107L9.715 20.02l-4.428-4.21 6.177-8.363Z'
/** The Safe symbol, filled, on the 100 grid of its disc */
export const SAFE_SYMBOL_PATHS = [
  'M74.8947 50.8828H68.7888C66.9651 50.8828 65.4876 52.406 65.4876 54.2856V63.4209C65.4876 65.3006 64.0098 66.8238 62.1864 66.8238H37.8951C36.0715 66.8238 34.5938 68.347 34.5938 70.2268V76.5207C34.5938 78.4003 36.0715 79.9235 37.8951 79.9235H63.5923C65.416 79.9235 66.8725 78.4003 66.8725 76.5207V71.4709C66.8725 69.5913 68.3502 68.2578 70.1739 68.2578H74.8935C76.717 68.2578 78.1947 66.7346 78.1947 64.8548V54.2462C78.1947 52.3665 76.7182 50.8828 74.8947 50.8828Z',
  'M34.5833 38.3777C34.5833 36.4979 36.0611 34.9747 37.8847 34.9747H62.161C63.9847 34.9747 65.4622 33.4515 65.4622 31.5719V25.2779C65.4622 23.3982 63.9847 21.875 62.161 21.875H36.4773C34.6539 21.875 33.1761 23.3982 33.1761 25.2779V30.1277C33.1761 32.0073 31.6986 33.5305 29.8749 33.5305H25.1763C23.3527 33.5305 21.875 35.0537 21.875 36.9335V47.5536C21.875 49.4334 23.3588 50.8801 25.1824 50.8801H31.2882C33.1119 50.8801 34.5896 49.357 34.5896 47.4772L34.5833 38.3777Z',
  'M47.1561 44.2715H53.0211C54.9325 44.2715 56.4831 45.871 56.4831 47.84V53.8856C56.4831 55.8556 54.9313 57.4539 53.0211 57.4539H47.1561C45.2449 57.4539 43.6943 55.8543 43.6943 53.8856V47.84C43.6943 45.8698 45.2461 44.2715 47.1561 44.2715Z'
] as const
