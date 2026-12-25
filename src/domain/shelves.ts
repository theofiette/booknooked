// Placing the books of one year on the shelves of the 3D room (home page).
// Pure functions: no dependency on React, on the database or on the drawing.

import { formatRating } from './bookList'
import type { Book } from './types'

/** Size of the bookcase, in any unit as long as it is always the same. */
export interface ShelfSpace {
  length: number // of one shelf
  rows: number // number of shelves
  minWidth: number // thinnest and thickest spines
  maxWidth: number
  gap: number // between two books
  leanRoom: number // free space the last book needs to lean on the others
}

/** Place of a book, in the same order as the books given. */
export interface ShelfPlace {
  left: number // from the left end of the shelf
  width: number
  row: number // 0 = top shelf
  leans: boolean
}

/**
 * Places books side by side, shelf after shelf. A thick book has a thick
 * spine. When a year has too many books, all the spines get thinner until
 * everything fits: no book is ever left out.
 * In: the number of pages of each book (may be unknown), the bookcase.
 * Out: one place per book. Effects: none.
 */
export function placeOnShelves(pageCounts: readonly (number | undefined)[], space: ShelfSpace): ShelfPlace[] {
  const widths = pageCounts.map((pages) => widthOf(pages, space))
  for (let scale = 1; ; scale *= 0.97) {
    const places = fill(widths.map((width) => width * scale), { ...space, gap: space.gap * scale })
    if ((places.at(-1)?.row ?? 0) < space.rows) {
      return places
    }
  }
}

/**
 * Gives the width of a spine.
 * In: the number of pages (may be unknown), the bookcase. Out: the width.
 * Effects: none.
 */
function widthOf(pages: number | undefined, { minWidth, maxWidth }: ShelfSpace): number {
  const share = Math.max(0, Math.min(((pages || 350) - 100) / 600, 1))
  return minWidth + share * (maxWidth - minWidth)
}

/** A book to place: its size, and the place chosen by the user, if any. */
export type ShelvedBook = Pick<Book, 'pageCount' | 'shelf' | 'shelfPlace'>

/**
 * Places the books of a year where the user put them, with the gaps left
 * between them. A book never moved goes to the end of the first shelf with
 * room. When there is no room left, the gaps close, then all the spines get
 * thinner: no book is ever left out. Without any chosen place, see
 * placeOnShelves.
 * In: the books in reading order, the bookcase. Out: one place per book.
 * Effects: none.
 */
export function arrangeBooks(books: readonly ShelvedBook[], space: ShelfSpace): ShelfPlace[] {
  if (!books.some((book) => book.shelf !== undefined)) {
    return placeOnShelves(books.map((book) => book.pageCount), space)
  }
  const widths = books.map((book) => widthOf(book.pageCount, space))
  for (let scale = 1; ; scale *= 0.97) {
    const places = settle(books, widths.map((width) => width * scale), { ...space, gap: space.gap * scale })
    if (places) {
      return places
    }
  }
}

/** A book on its shelf. */
interface Standing {
  index: number // in the list of books
  left: number
  width: number
}

/**
 * Places books of known widths.
 * In: the books, their widths, the bookcase. Out: one place per book, or
 * undefined if they do not fit. Effects: none.
 */
function settle(
  books: readonly ShelvedBook[],
  widths: readonly number[],
  { length, rows, gap }: ShelfSpace,
): ShelfPlace[] | undefined {
  const all = books.map((book, index) => ({ ...book, index, width: widths[index] ?? 0 }))
  const shelves: Standing[][] = Array.from({ length: rows }, () => [])
  const hasRoom = (shelf: readonly Standing[], width: number) =>
    shelf.reduce((sum, b) => sum + b.width + gap, width) <= length
  const waiting = new Set(all.map((b) => b.index))
  for (const { index, width, shelf = -1, shelfPlace = 0 } of [...all].sort(
    (a, b) => (a.shelfPlace ?? 0) - (b.shelfPlace ?? 0),
  )) {
    const row = shelves[shelf]
    if (row) {
      if (!hasRoom(row, width)) {
        return undefined
      }
      row.push({ index, width, left: shelfPlace * length })
      waiting.delete(index)
    }
  }
  const spread = shelves.map((shelf) => standApart(shelf, length, gap))
  for (const { index, width } of all.filter((b) => waiting.has(b.index))) {
    const endOf = (shelf: readonly Standing[]) => {
      const last = shelf.at(-1)
      return last ? last.left + last.width + gap : 0
    }
    let row = spread.findIndex((shelf) => endOf(shelf) + width <= length)
    if (row < 0) {
      row = spread.findIndex((shelf) => hasRoom(shelf, width))
    }
    const shelf = spread[row]
    if (!shelf) {
      return undefined
    }
    spread[row] = standApart([...shelf, { index, width, left: endOf(shelf) }], length, gap)
  }
  const places: ShelfPlace[] = []
  spread.forEach((shelf, row) =>
    shelf.forEach(({ index, left, width }) => {
      places[index] = { left, width, row, leans: false }
    }),
  )
  return places
}

/**
 * Moves the books of one shelf as little as possible so that they neither
 * overlap nor go past its ends. They must fit.
 * In: the books from left to right, the length of the shelf, the space
 * between two books. Out: the same books, moved. Effects: none.
 */
function standApart<T extends { left: number; width: number }>(shelf: readonly T[], length: number, gap: number): T[] {
  let edge = 0
  const pushed = shelf.map((book) => {
    const left = Math.max(book.left, edge)
    edge = left + book.width + gap
    return { ...book, left }
  })
  edge = length
  return pushed
    .reverse()
    .map((book) => {
      const left = Math.max(0, Math.min(book.left, edge - book.width))
      edge = left - gap
      return { ...book, left }
    })
    .reverse()
}

/**
 * Puts one book on a shelf: it stays where it is put, and its neighbours
 * step aside, on the side where they are.
 * In: the places of all the books, the one that moves, the shelf and the
 * left edge aimed at, the bookcase. Out: the new places, or undefined if
 * there is no room on this shelf. Effects: none.
 */
export function moveOnShelves(
  places: readonly ShelfPlace[],
  moving: number,
  row: number,
  aimed: number,
  { length, gap }: Pick<ShelfSpace, 'length' | 'gap'>,
): ShelfPlace[] | undefined {
  const width = places[moving]?.width ?? 0
  const left = Math.max(0, Math.min(aimed, length - width))
  const center = aimed + width / 2 // past the ends too: it can become the first or the last
  const others = places
    .map((place, index) => ({ index, left: place.left, width: place.width, row: place.row }))
    .filter((b) => b.row === row && b.index !== moving)
    .sort((a, b) => a.left - b.left)
  if (others.reduce((sum, b) => sum + b.width + gap, width) > length) {
    return undefined
  }
  let edge = left
  const before = others
    .filter((b) => b.left + b.width / 2 < center)
    .reverse()
    .map((b) => {
      const moved = { ...b, left: Math.min(b.left, edge - gap - b.width) }
      edge = moved.left
      return moved
    })
    .reverse()
  const after = others.filter((b) => b.left + b.width / 2 >= center)
  // A book pushed past the left end comes back, and pushes the others.
  const shelf = standApart([...before, { index: moving, left, width, row }, ...after], length, gap)
  const lefts = new Map(shelf.map((b) => [b.index, b.left]))
  return places.map((place, index) => ({
    ...place,
    leans: false,
    row: index === moving ? row : place.row,
    left: lefts.get(index) ?? place.left,
  }))
}

/**
 * Tells where a book was put, for screen readers.
 * In: the places of all the books, their titles, the book. Out: such as
 * « l’étagère 2, après Dracula ». Effects: none.
 */
export function describePlace(places: readonly ShelfPlace[], titles: readonly string[], index: number): string {
  const { row = 0, left = 0 } = places[index] ?? {}
  let before: number | undefined
  places.forEach((place, i) => {
    if (i !== index && place.row === row && place.left < left && place.left > (places[before ?? -1]?.left ?? -1)) {
      before = i
    }
  })
  const neighbour = before === undefined ? 'en premier' : `après ${titles[before] ?? ''}`
  return `l’étagère ${row + 1}, ${neighbour}`
}

/**
 * Fills shelves from left to right, as many as needed.
 * In: the widths of the books, the bookcase. Out: their places.
 * Effects: none.
 */
function fill(widths: readonly number[], { length, gap, leanRoom }: ShelfSpace): ShelfPlace[] {
  let left = 0
  let row = 0
  return widths.map((width, i) => {
    if (left > 0 && left + width > length) {
      left = 0
      row += 1
    }
    const place = { left, width, row, leans: false }
    left += width + gap
    // A book alone on its shelf has nothing to lean on.
    place.leans = i === widths.length - 1 && place.left > 0 && left + leanRoom < length
    return place
  })
}

/**
 * Chooses the look of each book among a few, never the same twice in a row.
 * In: the look each book would like, the number of looks. Out: the looks.
 * Effects: none.
 */
export function varyNeighbours(wanted: readonly number[], count: number): number[] {
  let last = -1
  return wanted.map((look) => {
    last = look === last ? (look + 5) % count : look
    return last
  })
}

/**
 * Cuts a title for a spine: without its subtitle, on one line or two lines
 * of close lengths.
 * In: the title. Out: the text on one line, and on two lines (the second
 * one is empty for a single word). Effects: none.
 */
export function spineTitle(title: string): { line: string; halves: readonly [string, string] } {
  const line = title.split(/ ?[:,] ou |, ou | : /)[0] ?? title
  const words = line.split(' ')
  let halves: readonly [string, string] = [line, '']
  for (let i = 1; i < words.length; i += 1) {
    const cut = [words.slice(0, i).join(' '), words.slice(i).join(' ')] as const
    if (Math.max(cut[0].length, cut[1].length) < Math.max(halves[0].length, halves[1].length)) {
      halves = cut
    }
  }
  return { line, halves }
}

/**
 * Writes what the paper tag says about a book, under its title.
 * In: a read book. Out: its authors, the day it was finished and its
 * rating, each only if known. Effects: none.
 */
export function tagLines(book: Pick<Book, 'authors' | 'endDate' | 'rating'>): string[] {
  const lines: string[] = []
  if (book.authors.length > 0) {
    lines.push(book.authors.join(', '))
  }
  if (book.endDate !== undefined) {
    const day = new Date(`${book.endDate}T12:00`).toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
    lines.push(`Terminé le ${day}`)
  }
  if (book.rating !== undefined) {
    lines.push(`Note : ${formatRating(book.rating)} / 5`)
  }
  return lines
}
