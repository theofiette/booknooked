// The room there is for books in the 3D bookcase. Apart from the drawing, so
// that the pages can use it without loading three.js.

import { arrangeBooks, booksThatFit, fitsWith, type BookPlace, type ShelvedBook } from '../../domain/shelves'
import type { Book } from '../../domain/types'
import { stableIndex, stablePick } from '../../domain/variety'
import { bookShape, motion } from './look'
import places from './places.json'

const { case: bookcase } = places

/** The bookcase, for the functions that place the books. */
export const shelfSpace = {
  length: bookcase.w - 2 * bookShape.shelfMargin,
  rows: bookcase.rows,
  minWidth: bookShape.minWidth,
  maxWidth: bookShape.maxWidth,
  gap: bookShape.gap,
  leanRoom: bookShape.leanRoom,
  clearance: bookShape.clearance,
}

/** Size of a book, always the same for a title. In: the book. Out: it, with its height and depth. Effects: none. */
export function sized(book: Book): Book & ShelvedBook {
  return {
    ...book,
    height: stablePick(`${book.title}h`, bookShape.heights),
    depth: 0.4 + 0.012 * stableIndex(book.title, 4),
  }
}

/**
 * Tells how fast the mouse moves the camera along the shelves.
 * In: the height of the mouse, from -1 (bottom of the view) to 1 (top). Out:
 * the speed, in units per second: up above 0, down below, 0 away from the
 * two edges. Effects: none.
 */
export function scrollSpeed(mouseY: number): number {
  const past = Math.min(1, Math.abs(mouseY)) - (1 - motion.edge)
  return past <= 0 ? 0 : Math.sign(mouseY) * (past / motion.edge) * motion.scroll
}

/** Side of a book where its paper tag is. */
export type TagSide = 'above' | 'under'

/**
 * Chooses the side of a paper tag: it only changes when there is no more
 * room, so that the tag does not jump.
 * In: the side it is on, and whether it fits on each side. Out: the side.
 * Effects: none.
 */
export function tagSide(side: TagSide, fits: Readonly<Record<TagSide, boolean>>): TagSide {
  const other = side === 'above' ? 'under' : 'above'
  return !fits[side] && fits[other] ? other : side
}

/** Place of a book, as it is saved. */
export type ChosenPlace = Required<Pick<Book, 'id' | 'shelf' | 'shelfPlace'>> & Pick<Book, 'shelfPose' | 'shelfLevel'>

/**
 * Turns places into what is saved.
 * In: the ids of the books, their places in the same order. Out: one place
 * to save per book. Effects: none.
 */
export function chosenPlaces(ids: readonly string[], places: readonly BookPlace[]): ChosenPlace[] {
  return places.flatMap(({ row, left, pose, level }, i) => {
    const id = ids[i]
    return id === undefined
      ? []
      : [
          {
            id,
            shelf: row,
            shelfPlace: Math.min(1, left / shelfSpace.length),
            shelfPose: pose === 'standing' ? undefined : pose,
            shelfLevel: level === 0 ? undefined : level,
          },
        ]
  })
}

/**
 * Finds the books of a year that stand in the bookcase.
 * In: the books read during the year, in reading order. Out: the same ones,
 * without those taken out and those without room. Effects: none.
 */
export function booksInCase(books: readonly Book[]): Book[] {
  return booksThatFit(books, sized, shelfSpace)
}

/**
 * Finds where the books of a year stand, to keep them there.
 * In: the books read during the year, in reading order. Out: the place of
 * each one in the bookcase. Effects: none.
 */
export function placesInCase(books: readonly Book[]): ChosenPlace[] {
  const inside = booksInCase(books)
  const places = arrangeBooks(inside.map(sized), shelfSpace).flatMap((place) => place ?? [])
  return chosenPlaces(inside.map(({ id }) => id), places)
}

/**
 * Tells if a book can be put back without driving another one out.
 * In: the books read during the year, in reading order, and the id of the
 * book. Out: true if there is room for it. Effects: none.
 */
export function hasRoomInCase(books: readonly Book[], id: string): boolean {
  return fitsWith(books, id, sized, shelfSpace)
}
