// The room there is for books in the bookcase of each 3D room. Apart from the
// drawing, so that the pages can use it without loading three.js.

import type { RoomName } from '../../domain/room'
import { arrangeBooks, booksThatFit, fitsWith, type BookPlace, type PileSpace, type ShelvedBook } from '../../domain/shelves'
import type { Book } from '../../domain/types'
import { stableIndex, stablePick } from '../../domain/variety'
import { bookShape, motion } from './look'
import { shelvingOf } from './shelving'

/** Gives the bookcase of a room to the functions that place the books. In: the name of the room. Out: the bookcase. Effects: none. */
export function shelfSpace(room: RoomName): PileSpace {
  const { shelves, minWidth, maxWidth, clearance } = shelvingOf(room)
  return {
    lengths: shelves.map(({ length }) => length),
    minWidth,
    maxWidth,
    clearance,
    gap: bookShape.gap,
    leanRoom: bookShape.leanRoom,
  }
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
 * Tells how fast the mouse moves the camera along the shelves, up and down
 * or sideways.
 * In: the place of the mouse, from -1 (bottom or left of the view) to 1
 * (top or right). Out: the speed, in units per second: up or to the right
 * above 0, down or to the left below, 0 away from the two edges. Effects:
 * none.
 */
export function scrollSpeed(mouse: number): number {
  const past = Math.min(1, Math.abs(mouse)) - (1 - motion.edge)
  return past <= 0 ? 0 : Math.sign(mouse) * (past / motion.edge) * motion.scroll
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
 * In: the ids of the books, their places in the same order, the room. Out:
 * one place to save per book. Effects: none.
 */
export function chosenPlaces(ids: readonly string[], places: readonly BookPlace[], room: RoomName): ChosenPlace[] {
  const { lengths } = shelfSpace(room)
  return places.flatMap(({ row, left, pose, level }, i) => {
    const id = ids[i]
    return id === undefined
      ? []
      : [
          {
            id,
            shelf: row,
            shelfPlace: Math.min(1, left / (lengths[row] ?? 1)),
            shelfPose: pose === 'standing' ? undefined : pose,
            shelfLevel: level === 0 ? undefined : level,
          },
        ]
  })
}

/**
 * Finds the books of a year that stand in the bookcase.
 * In: the books read during the year, in reading order, and the room of the
 * year. Out: the same ones, without those taken out and those without room.
 * Effects: none.
 */
export function booksInCase(books: readonly Book[], room: RoomName): Book[] {
  return booksThatFit(books, sized, shelfSpace(room))
}

/**
 * Finds where the books of a year stand, to keep them there.
 * In: the books read during the year, in reading order, and the room of the
 * year. Out: the place of each one in the bookcase. Effects: none.
 */
export function placesInCase(books: readonly Book[], room: RoomName): ChosenPlace[] {
  const inside = booksInCase(books, room)
  const places = arrangeBooks(inside.map(sized), shelfSpace(room)).flatMap((place) => place ?? [])
  return chosenPlaces(inside.map(({ id }) => id), places, room)
}

/**
 * Tells if a book can be put back without driving another one out.
 * In: the books read during the year, in reading order, the id of the book,
 * and the room of the year. Out: true if there is room for it. Effects: none.
 */
export function hasRoomInCase(books: readonly Book[], id: string, room: RoomName): boolean {
  return fitsWith(books, id, sized, shelfSpace(room))
}
