// Placing the books of one year on the shelves of the 3D room (home page).
// Pure functions: no dependency on React, on the database or on the drawing.

import { formatRating } from './bookList'
import type { Book } from './types'

/** The same sum in another order is not exactly the same number. */
const ROUNDING = 1e-9

/** Size of the bookcase, in any unit as long as it is always the same. */
export interface ShelfSpace {
  lengths: readonly number[] // of each shelf, in reading order: from top to bottom, then from left to right
  minWidth: number // thinnest and thickest spines
  maxWidth: number
  gap: number // between two books
  leanRoom: number // free space the last book needs to lean on the others
}

/** Place of a book, in the same order as the books given. */
export interface ShelfPlace {
  left: number // from the left end of the shelf
  width: number
  row: number // which shelf, 0 = the first one
  leans: boolean
}

/**
 * Places books side by side, shelf after shelf. A thick book has a thick
 * spine, always the same. Once the last shelf is full, a book goes to the
 * end of the first shelf with room, if there is one.
 * In: the number of pages of each book (may be unknown), the bookcase.
 * Out: one place per book, undefined without room. Effects: none.
 */
export function placeOnShelves(
  pageCounts: readonly (number | undefined)[],
  space: ShelfSpace,
): (ShelfPlace | undefined)[] {
  const { lengths, gap, leanRoom } = space
  const ends = lengths.map(() => 0)
  const fits = (row: number, width: number) => (ends[row] ?? Infinity) + width <= (lengths[row] ?? 0) + ROUNDING
  let current = 0
  let last: ShelfPlace | undefined
  const places = pageCounts.map((pages) => {
    const width = widthOf(pages, space)
    if (!fits(current, width) && current < lengths.length - 1) {
      current += 1
    }
    const row = fits(current, width) ? current : ends.findIndex((_, i) => fits(i, width))
    const left = ends[row]
    if (left === undefined) {
      return undefined
    }
    ends[row] = left + width + gap
    last = { left, width, row, leans: false }
    return last
  })
  // A book alone on its shelf has nothing to lean on.
  if (last && last.left > 0 && last.left + last.width + gap + leanRoom < (lengths[last.row] ?? 0)) {
    last.leans = true
  }
  return places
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

/** How a book is put on its shelf: spine out, flat (spine out too), or cover out. */
export type Pose = 'standing' | 'lying' | 'facing'

/** What a turn makes of each pose. */
export const NEXT_POSE: Readonly<Record<Pose, Pose>> = { standing: 'lying', lying: 'facing', facing: 'standing' }

/** A book to place: its size, and the place chosen by the user, if any. */
export type ShelvedBook = Pick<Book, 'pageCount' | 'shelf' | 'shelfPlace' | 'shelfPose' | 'shelfLevel'> & {
  height: number
  depth: number // from the spine to the edge of the pages
}

/** Place of a book that can be put in any way. */
export interface BookPlace extends ShelfPlace {
  height: number
  depth: number
  pose: Pose
  level: number // in a pile, 0 = on the shelf itself
  under: number // height of the books under it
  room: number // length taken on the shelf, by the whole pile for a lying book
}

/** What stands on a shelf: one book, or a pile of lying books from bottom to top. */
interface Block {
  books: { index: number; place: BookPlace }[]
  left: number
  width: number
}

/** Length a book takes on its shelf. In: its size and pose. Out: the length. Effects: none. */
export function spanOf({ pose, width, height, depth }: Pick<BookPlace, 'pose' | 'width' | 'height' | 'depth'>): number {
  return pose === 'standing' ? width : pose === 'lying' ? height : depth
}

/** Height of a pile. In: its books. Out: the height. Effects: none. */
function heightOf(books: Block['books']): number {
  return books.reduce((sum, { place }) => sum + place.width, 0)
}

/** Makes a block. In: its books from bottom to top, its left edge. Out: the block. Effects: none. */
function blockOf(books: Block['books'], left: number): Block {
  return { books, left, width: Math.max(...books.map(({ place }) => spanOf(place))) }
}

/** Tells if one more block fits on a shelf. In: what is on the shelf, the length of the block, the length of the shelf, the space between two books. Out: true if it fits. Effects: none. */
function hasRoom(shelf: readonly Block[], width: number, length: number, gap: number): boolean {
  return shelf.reduce((sum, b) => sum + b.width + gap, width) <= length + ROUNDING
}

/**
 * Turns shelves of blocks into one place per book.
 * In: the shelves, the first one first. Out: the places, in the order of the
 * list of books. Effects: none.
 */
function placesOf(shelves: readonly (readonly Block[])[]): BookPlace[] {
  const places: BookPlace[] = []
  shelves.forEach((shelf, row) =>
    shelf.forEach(({ books, left, width }) => {
      let under = 0
      books.forEach(({ index, place }, level) => {
        places[index] = { ...place, row, left, room: width, level, under, leans: false }
        under += place.width
      })
    }),
  )
  return places
}

/**
 * Places the books of a year where the user put them, with the gaps left
 * between them. A book never moved goes to the end of the first shelf with
 * room, closing the gaps if it must. The books keep their size: one that
 * finds no room gets no place. Without any chosen place, see
 * placeOnShelves.
 * In: the books in reading order, the bookcase. Out: one place per book,
 * undefined without room. Without the books that got none, the others get
 * the same places. Effects: none.
 */
export function arrangeBooks(books: readonly ShelvedBook[], space: PileSpace): (BookPlace | undefined)[] {
  if (books.some((book) => book.shelf !== undefined)) {
    return settle(books, space)
  }
  return placeOnShelves(books.map((book) => book.pageCount), space).map((spot, i) =>
    spot && {
      ...spot,
      height: books[i]?.height ?? 0,
      depth: books[i]?.depth ?? 0,
      pose: 'standing',
      level: 0,
      under: 0,
      room: spot.width,
    },
  )
}

/**
 * Finds the books of a year that stand in the bookcase.
 * In: the books in reading order; sized, which gives the size of a book; the
 * bookcase. Out: the same books, without those taken out by the user and
 * those without room. Effects: none.
 */
export function booksThatFit(
  books: readonly Book[],
  sized: (book: Book) => ShelvedBook,
  space: PileSpace,
): Book[] {
  const wanted = books.filter((book) => !book.shelfOut)
  const places = arrangeBooks(wanted.map(sized), space)
  return wanted.filter((_, i) => places[i])
}

/**
 * Tells if a book taken out can come back without driving another one out.
 * In: the books of the year in reading order, the id of the one to put back,
 * the size of a book, the bookcase. Out: true if there is room. Effects:
 * none.
 */
export function fitsWith(
  books: readonly Book[],
  id: string,
  sized: (book: Book) => ShelvedBook,
  space: PileSpace,
): boolean {
  const before = booksThatFit(books, sized, space)
  const after = new Set(
    booksThatFit(books.map((book) => (book.id === id ? { ...book, shelfOut: undefined } : book)), sized, space).map(
      (book) => book.id,
    ),
  )
  return after.has(id) && before.every((book) => after.has(book.id))
}

/** The bookcase, when books can be piled. */
export interface PileSpace extends ShelfSpace {
  clearance: number // free height above a shelf
}

/**
 * Places books when the user chose some of the places.
 * In: the books, the bookcase. Out: one place per book, undefined without
 * room. Effects: none.
 */
function settle(books: readonly ShelvedBook[], space: PileSpace): (BookPlace | undefined)[] {
  const { lengths, clearance, gap } = space
  const all = books.map((book, index) => {
    const place: BookPlace = {
      left: 0,
      row: 0,
      leans: false,
      level: 0,
      under: 0,
      room: 0,
      pose: (book.shelf !== undefined && book.shelfPose) || 'standing',
      width: widthOf(book.pageCount, space),
      height: book.height,
      depth: book.depth,
    }
    return { index, place, book }
  })
  const shelves: Block[][] = lengths.map(() => [])
  const isChosen = ({ book }: (typeof all)[number]) => shelves[book.shelf ?? -1] !== undefined
  const chosen = all
    .filter(isChosen)
    .sort(
      (a, b) =>
        (a.book.shelfPlace ?? 0) - (b.book.shelfPlace ?? 0) || (a.book.shelfLevel ?? 0) - (b.book.shelfLevel ?? 0),
    )
  // A shelf too full for a book, saved when full years had thinner books: it
  // looks for another place, before the books never moved.
  const waiting: typeof all = []
  for (const item of chosen) {
    const { index, place, book } = item
    const shelf = shelves[book.shelf ?? -1] ?? []
    const length = lengths[book.shelf ?? -1] ?? 0
    const left = (book.shelfPlace ?? 0) * length
    const pile = shelf.findIndex((b) => b.left === left && place.pose === 'lying' && b.books[0]?.place.pose === 'lying')
    const below = shelf[pile]
    const onPile = below && heightOf(below.books) + place.width <= clearance
    const block = blockOf(onPile ? [...below.books, { index, place }] : [{ index, place }], left)
    if (!hasRoom(onPile ? shelf.filter((b) => b !== below) : shelf, block.width, length, gap)) {
      waiting.push({ ...item, place: { ...place, pose: 'standing' } })
    } else if (onPile) {
      shelf[pile] = block
    } else {
      shelf.push(block)
    }
  }
  waiting.push(...all.filter((item) => !isChosen(item)))
  const spread = shelves.map((shelf, row) => standApart(shelf, lengths[row] ?? 0, gap))
  for (const { index, place } of waiting) {
    const endOf = (shelf: readonly Block[]) => {
      const last = shelf.at(-1)
      return last ? last.left + last.width + gap : 0
    }
    let row = spread.findIndex((shelf, i) => endOf(shelf) + place.width <= (lengths[i] ?? 0))
    if (row < 0) {
      row = spread.findIndex((shelf, i) => hasRoom(shelf, place.width, lengths[i] ?? 0, gap))
    }
    const shelf = spread[row]
    if (shelf) {
      spread[row] = standApart([...shelf, blockOf([{ index, place }], endOf(shelf))], lengths[row] ?? 0, gap)
    }
  }
  const places = placesOf(spread)
  return books.map((_, i) => places[i])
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
 * step aside, on the side where they are. A lying book put on lying books
 * goes on top of the pile. A book taken from a pile lets the others down.
 * In: the places of all the books, the one that moves, the shelf and the
 * middle aimed at along it, the bookcase, and whether it can go on a pile.
 * Out: the new places, or undefined if there is no room on this shelf.
 * Effects: none.
 */
export function moveOnShelves(
  places: readonly BookPlace[],
  moving: number,
  row: number,
  middle: number,
  space: Pick<PileSpace, 'lengths' | 'gap' | 'clearance'>,
  piles = true,
): BookPlace[] | undefined {
  const { lengths, clearance, gap } = space
  const place = places[moving]
  const length = lengths[row]
  if (!place || length === undefined) {
    return undefined
  }
  const shelves = blocksOf(places, moving, lengths.length)
  const others = shelves[row] ?? []
  const pile = others.findIndex(
    (b) =>
      piles &&
      place.pose === 'lying' &&
      b.books[0]?.place.pose === 'lying' &&
      Math.abs(b.left + b.width / 2 - middle) < b.width / 2 &&
      heightOf(b.books) + place.width <= clearance,
  )
  const below = others[pile]
  if (below) {
    const higher = blockOf([...below.books, { index: moving, place }], below.left)
    if (hasRoom(others.filter((b) => b !== below), higher.width, length, gap)) {
      shelves[row] = standApart(others.map((b) => (b === below ? higher : b)), length, gap)
      return placesOf(shelves)
    }
  }
  const width = spanOf(place)
  if (!hasRoom(others, width, length, gap)) {
    return undefined
  }
  const left = Math.max(0, Math.min(middle - width / 2, length - width))
  let edge = left
  const before = others
    .filter((b) => b.left + b.width / 2 < middle)
    .reverse()
    .map((b) => {
      const moved = { ...b, left: Math.min(b.left, edge - gap - b.width) }
      edge = moved.left
      return moved
    })
    .reverse()
  const after = others.filter((b) => b.left + b.width / 2 >= middle)
  // A book pushed past the left end comes back, and pushes the others.
  shelves[row] = standApart([...before, blockOf([{ index: moving, place }], left), ...after], length, gap)
  return placesOf(shelves)
}

/**
 * Finds the blocks of each shelf.
 * In: the places of all the books, one to leave out, the number of shelves.
 * Out: the blocks from left to right, shelf by shelf. Effects: none.
 */
function blocksOf(places: readonly BookPlace[], without: number, rows: number): Block[][] {
  const shelves: Block[][] = Array.from({ length: rows }, () => [])
  places
    .map((place, index) => ({ place, index }))
    .filter(({ index }) => index !== without)
    .sort((a, b) => a.place.left - b.place.left || a.place.level - b.place.level)
    .forEach((book) => {
      const { left, row, pose } = book.place
      const shelf = shelves[row]
      const last = shelf?.at(-1)
      if (last && pose === 'lying' && last.left === left && last.books[0]?.place.pose === 'lying') {
        shelf?.splice(-1, 1, blockOf([...last.books, book], left))
      } else {
        shelf?.push(blockOf([book], left))
      }
    })
  return shelves
}

/**
 * Turns a book where it is: standing, then lying, then cover out. A pose
 * without room on its shelf is skipped.
 * In: the places of all the books, the one to turn, the bookcase. Out: the
 * new places; the same ones if it can only stay as it is. Effects: none.
 */
export function turnOnShelf(
  places: readonly BookPlace[],
  turning: number,
  space: Pick<PileSpace, 'lengths' | 'gap' | 'clearance'>,
): readonly BookPlace[] {
  const place = places[turning]
  if (!place) {
    return places
  }
  for (let pose = NEXT_POSE[place.pose]; pose !== place.pose; pose = NEXT_POSE[pose]) {
    const turned = places.map((p, i) => (i === turning ? { ...p, pose, level: 0 } : p))
    const next = moveOnShelves(turned, turning, place.row, place.left + place.room / 2, space, false)
    if (next) {
      return next
    }
  }
  return places
}

/**
 * Tells where a book was put, for screen readers.
 * In: the places of all the books, their titles, the book. Out: such as
 * « l’étagère 2, après Dracula ». Effects: none.
 */
export function describePlace(places: readonly BookPlace[], titles: readonly string[], index: number): string {
  const { row = 0, left = 0, level = 0 } = places[index] ?? {}
  let before: number | undefined
  places.forEach((place, i) => {
    if (level > 0 && place.row === row && place.left === left && place.level === level - 1 && place.pose === 'lying') {
      before = i
    } else if (level === 0 && place.row === row && place.left < left && place.left >= (places[before ?? -1]?.left ?? 0)) {
      before = i
    }
  })
  const neighbour = before === undefined ? 'en premier' : `${level > 0 ? 'sur' : 'après'} ${titles[before] ?? ''}`
  return `l’étagère ${row + 1}, ${neighbour}`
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
