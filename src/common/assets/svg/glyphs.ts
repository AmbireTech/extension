/**
 * The shared glyphs of the design (the IconTable on the design canvas), each drawn once on a
 * 24 grid. Icons copy these paths and never redraw them, so a check or a chevron looks the
 * same everywhere.
 */

import type { NumberProp } from 'react-native-svg'

/** The one line width of every glyph on its 24 grid; it scales with the icon, like a letter */
export const GLYPH_STROKE_WIDTH = 2
/**
 * The thinnest and the thickest line, in points, that an icon is drawn with: a small icon does
 * not turn hairline and a big one does not turn bold next to the text around it
 */
export const MIN_GLYPH_LINE = 1.5
export const MAX_GLYPH_LINE = 2

/**
 * The line width of an icon drawn in a `viewBoxSize` box (its longer side): 2 on the 24 grid,
 * so it grows with the icon, but kept between `MIN_GLYPH_LINE` and `MAX_GLYPH_LINE` once the
 * box is drawn `drawnSize` points big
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
 * The 24 grid cropped to the glyph plus half its line, so an icon fills the box its callers
 * give it, as the older, tightly drawn icons did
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
