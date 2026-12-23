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
 * In: a place, and the piece's width as a share of the page. Out: the same
 * place, brought back so that the piece is entirely between the left and
 * right edges, and not above the top. Effects: none.
 */
export function keepOnPage(place: PiecePlace, width: number): PiecePlace {
  return {
    ...place,
    x: Math.max(0, Math.min(place.x, 1 - Math.min(width, 1))),
    y: Math.max(0, Math.round(place.y)),
  }
}

/**
 * Resizes a piece from its bottom right corner.
 * In: its place, the wanted width and height in pixels, and the page. Out:
 * the new place, not narrower than the minimum nor past the right edge.
 * The height is a minimum: a paper always shows its whole text. Effects:
 * none.
 */
export function resizePlace(place: PiecePlace, width: number, height: number, page: PageSize): PiecePlace {
  const min = Math.min(page.minPieceWidth / page.width, 1 - place.x)
  return {
    ...place,
    width: Math.max(min, Math.min(width / page.width, 1 - place.x)),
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
