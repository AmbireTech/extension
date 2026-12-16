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
