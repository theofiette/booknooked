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
  const widths = pageCounts.map((pages) => {
    const share = Math.max(0, Math.min(((pages || 350) - 100) / 600, 1))
    return space.minWidth + share * (space.maxWidth - space.minWidth)
  })
  for (let scale = 1; ; scale *= 0.97) {
    const places = fill(widths.map((width) => width * scale), { ...space, gap: space.gap * scale })
    if ((places.at(-1)?.row ?? 0) < space.rows) {
      return places
    }
  }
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
