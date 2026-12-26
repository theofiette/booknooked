// Free layout of a reading sheet: where each piece (paper, picture, tag
// sticker) is glued on the page, its size, and its look. A piece without a
// place yet is laid out by the page itself. Pure functions: no dependency
// on React or on the database.

import { FASTENERS, type Fastener, type PieceLook, type PiecePlace, type ReadingSheet } from './types'

/** Sizes of the page when a piece is moved, in pixels. */
export interface PageSize {
  width: number
  minPieceWidth: number
}

/** How far a turned piece goes past its untouched frame, on each side;
 * negative when it is less wide or less high once turned. */
export interface Overhang {
  x: number // share of the page
  y: number // in pixels
}

/** Below this angle, a piece turned with the pointer settles straight. */
const STRAIGHT_ANGLE = 3

const NO_OVERHANG: Overhang = { x: 0, y: 0 }

/** An empty place of the page, clicked by the user. */
export interface PageSpot {
  x: number // share of the page
  y: number // in pixels
  places: Readonly<Record<string, PiecePlace>> // of every piece at that moment
}

/**
 * Names a tag sticker in the layout.
 * In: the tag id. Out: its key, which cannot be taken for a section or a
 * picture. Effects: none.
 */
export function stickerKey(tagId: string): string {
  return `tag:${tagId}`
}

/**
 * Keeps a piece on the page.
 * In: a place, the piece's width as a share of the page, and how far it
 * goes past its frame if it is turned. Out: the same place, brought back so
 * that the piece is entirely between the left and right edges, and not
 * above the top; a turned piece wider than the page is centered. Effects:
 * none.
 */
export function keepOnPage(place: PiecePlace, width: number, over: Overhang = NO_OVERHANG): PiecePlace {
  const min = over.x
  const max = 1 - Math.min(width, 1) - over.x
  return {
    ...place,
    x: max < min ? (min + max) / 2 : Math.max(min, Math.min(place.x, max)),
    y: Math.max(Math.ceil(over.y), Math.round(place.y)),
  }
}

/**
 * Measures how far a turned piece goes past its frame.
 * In: its width and height in pixels, its angle in degrees (absent = never
 * turned) and the page's width in pixels. Out: the overhang on each side;
 * none for a piece never turned, whose usual tilt is ignored. Effects: none.
 */
export function overhang(width: number, height: number, angle: number | undefined, pageWidth: number): Overhang {
  if (angle === undefined) {
    return NO_OVERHANG
  }
  const cos = Math.abs(Math.cos(toRadians(angle)))
  const sin = Math.abs(Math.sin(toRadians(angle)))
  return {
    x: (width * cos + height * sin - width) / 2 / pageWidth,
    y: (width * sin + height * cos - height) / 2,
  }
}

/**
 * Turns a vector, such as a move of the pointer.
 * In: the vector and the angle in degrees, clockwise on the screen. Out:
 * the turned vector. Effects: none.
 */
export function turnVector(x: number, y: number, angle: number): { x: number; y: number } {
  const cos = Math.cos(toRadians(angle))
  const sin = Math.sin(toRadians(angle))
  return { x: x * cos - y * sin, y: x * sin + y * cos }
}

/**
 * Gives the direction of a vector.
 * In: the vector. Out: its angle in degrees, clockwise from the right, as
 * CSS counts them. Effects: none.
 */
export function directionOf(x: number, y: number): number {
  return (Math.atan2(y, x) * 180) / Math.PI
}

/**
 * Brings an angle to its shortest writing.
 * In: an angle in degrees. Out: the same direction, above -180 and up to
 * 180, to the tenth of a degree. Effects: none.
 */
export function tidyAngle(angle: number): number {
  const rounded = Math.round(angle * 10) / 10
  const turned = ((rounded % 360) + 360) % 360
  return Math.round((turned > 180 ? turned - 360 : turned) * 10) / 10
}

/**
 * Helps to put a piece straight again.
 * In: the angle asked with the pointer. Out: 0 when it is less than 3
 * degrees away; the tidied angle otherwise. Effects: none.
 */
export function settleAngle(angle: number): number {
  const tidy = tidyAngle(angle)
  return Math.abs(tidy) < STRAIGHT_ANGLE ? 0 : tidy
}

/**
 * Keeps the top left corner of a turned piece where it was while its size
 * changes: it turns around its center, which moves with the size.
 * In: its place before (x and y), its sizes before and after in pixels, its
 * angle and the page's width in pixels. Out: the new x (share of the page)
 * and y (pixels). Effects: none.
 */
export function anchorCorner(
  place: Pick<PiecePlace, 'x' | 'y'>,
  before: { width: number; height: number },
  after: { width: number; height: number },
  angle: number,
  pageWidth: number,
): { x: number; y: number } {
  // Half of what was added, as seen before and after turning.
  const half = { x: (after.width - before.width) / 2, y: (after.height - before.height) / 2 }
  const turned = turnVector(half.x, half.y, angle)
  return { x: place.x + (turned.x - half.x) / pageWidth, y: place.y + turned.y - half.y }
}

/** Converts degrees to radians. In: degrees. Out: radians. Effects: none. */
function toRadians(angle: number): number {
  return (angle * Math.PI) / 180
}

/**
 * Resizes a piece from its bottom right corner.
 * In: its place, the wanted width and height in pixels, and the page. Out:
 * the new place, not narrower than the minimum nor past the right edge (a
 * turned piece: nor wider than the page, see keepOnPage for the edges).
 * The height is a minimum: a paper always shows its whole text. Effects:
 * none.
 */
export function resizePlace(place: PiecePlace, width: number, height: number, page: PageSize): PiecePlace {
  const max = place.angle ? 1 : 1 - place.x
  const min = Math.min(page.minPieceWidth / page.width, max)
  return {
    ...place,
    width: Math.max(min, Math.min(width / page.width, max)),
    height: Math.max(0, Math.round(height)),
  }
}

/**
 * Gives the level that puts a piece above all the others.
 * In: the places of the page and the piece key. Out: a level above every
 * other piece; the piece's own one if it is already on top, so that levels
 * do not grow while it is dragged. Effects: none.
 */
export function topLevel(places: Readonly<Record<string, PiecePlace>>, key: string): number {
  const others = Object.entries(places).reduce((max, [k, p]) => (k === key ? max : Math.max(max, p.level)), 0)
  return Math.max(others + 1, places[key]?.level ?? 0)
}

/**
 * Saves places in a sheet.
 * In: the sheet and the places that change, by piece key. Out: a new sheet;
 * the other pieces keep theirs. Effects: none.
 */
export function setPlaces(sheet: ReadingSheet, places: Readonly<Record<string, PiecePlace>>): ReadingSheet {
  return { ...sheet, places: { ...sheet.places, ...places } }
}

/**
 * Glues a new piece where the user clicked.
 * In: the sheet, the piece key, the place clicked and the piece's width as
 * a share of the page. Out: a new sheet where the piece is there, moved
 * back inside the page and on top; the other pieces are fixed where they
 * were, so that none moves. Effects: none.
 */
export function placeNewPiece(sheet: ReadingSheet, key: string, spot: PageSpot, width: number): ReadingSheet {
  const places = { ...spot.places, ...sheet.places }
  const place = keepOnPage({ x: spot.x, y: spot.y, width, level: topLevel(places, key) }, width)
  return { ...sheet, places: { ...places, [key]: place } }
}

/**
 * Takes a piece off the page, without deleting it.
 * In: the sheet and the piece key. Out: a new sheet where it has no place;
 * its look stays. Effects: none.
 */
export function removePlace(sheet: ReadingSheet, key: string): ReadingSheet {
  if (!sheet.places) {
    return sheet
  }
  return { ...sheet, places: Object.fromEntries(Object.entries(sheet.places).filter(([k]) => k !== key)) }
}

/**
 * Changes the look of a piece.
 * In: the sheet, the piece key and what changes (its color,
 * paper or fastener).
 * Out: a new sheet. Effects: none.
 */
export function setLook(sheet: ReadingSheet, key: string, look: PieceLook): ReadingSheet {
  return { ...sheet, looks: { ...sheet.looks, [key]: { ...sheet.looks?.[key], ...look } } }
}

/**
 * Forgets the place and look of a piece that left the sheet.
 * In: the sheet and the piece key. Out: a new sheet. Effects: none.
 */
export function forgetPiece(sheet: ReadingSheet, key: string): ReadingSheet {
  const copy = { ...removePlace(sheet, key) }
  if (sheet.looks) {
    copy.looks = Object.fromEntries(Object.entries(sheet.looks).filter(([k]) => k !== key))
  }
  return copy
}

/**
 * Gives the fastener to show for a piece.
 * In: the saved one, if any. Out: the same one; tape when there is none or
 * when it is no longer offered. Effects: none.
 */
export function currentFastener(saved: PieceLook['fastener']): Fastener {
  return FASTENERS.find((known) => known === saved) ?? 'tape'
}

/**
 * Gives what comes after a fastener when the user clicks it.
 * In: the current one. Out: the next one, back to the first after the
 * last (see FASTENERS). Effects: none.
 */
export function nextFastener(fastener: Fastener): Fastener {
  return FASTENERS[(FASTENERS.indexOf(fastener) + 1) % FASTENERS.length] ?? 'tape'
}
