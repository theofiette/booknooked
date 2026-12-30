// The shelves of each room: where they are, and the books they are made for.
// Apart from the drawing, so that the pages can use it without loading
// three.js.

import type { RoomName } from '../../domain/room'
import { bookShape, bookWidths } from './look'
import places from './places.json'

/** A shelf, as the books on it see it. */
export interface Shelf {
  left: number // where its first book can start
  length: number
  floor: number // what its books stand on
  height: number // up to the shelf above
}

/** A box, seen from the front. */
export interface Area {
  left: number
  right: number
  bottom: number
  top: number
}

/** The bookcase of a room. */
export interface Shelving {
  shelves: readonly Shelf[] // in reading order: from top to bottom, then from left to right
  minWidth: number // thinnest and thickest spines
  maxWidth: number
  clearance: number // free height above a shelf
  front: number // depth of its front edge, toward us
  line: number // usual depth of the spines
  areas: readonly Area[] // where the mouse brings the camera closer
  whole: Area // where it keeps it close
}

const { case: winter } = places

/** The winter bookcase: four long shelves. */
const winterShelving: Shelving = {
  shelves: Array.from({ length: winter.rows }, (_, row) => ({
    left: winter.x - winter.w / 2 + bookShape.shelfMargin,
    length: winter.w - 2 * bookShape.shelfMargin,
    floor: winter.bottom + (winter.rows - 1 - row) * winter.row + 0.038,
    height: winter.row - 0.038,
  })),
  ...bookWidths.winter,
  clearance: bookShape.clearance,
  front: winter.d,
  line: 0.5,
  areas: [],
  whole: {
    left: winter.x - winter.w / 2 - 0.08,
    right: winter.x + winter.w / 2 + 0.08,
    bottom: 0.525,
    top: winter.bottom + winter.row * winter.rows + 0.075,
  },
}

/** Units of the forest room in 1 metre: its books have the same height as the others. */
export const FOREST_METRE = 2.9

/** In metres, as in Blender: the inside of the two columns, their floors from top to bottom, and the long shelf over the window. */
const forest = {
  column: { from: 0.786, to: 1.339 },
  over: { from: -0.42, to: 0.695 },
  floors: [2.005, 1.68, 1.355, 1.03],
  pitch: 0.325,
  front: 0.3,
  line: 0.255,
  side: 1.385, // half of the bookcase
  inner: 0.74, // half of the space between the columns
  bottom: 0.705,
  top: 2.36,
} as const

/** Changes metres into units, for a box. In: the box. Out: the same, in units. Effects: none. */
const inUnits = (left: number, right: number, bottom: number, top: number): Area => ({
  left: left * FOREST_METRE,
  right: right * FOREST_METRE,
  bottom: bottom * FOREST_METRE,
  top: top * FOREST_METRE,
})

/** The forest bookcase: a column of four shelves on each side of the window, and a shelf over it. */
const forestShelving: Shelving = {
  shelves: forest.floors.flatMap((floor, i) => {
    const { column, over } = forest
    const spans = [[-column.to, -column.from], ...(i === 0 ? [[over.from, over.to]] : []), [column.from, column.to]]
    return spans.map(([from = 0, to = 0]) => ({
      left: from * FOREST_METRE,
      length: (to - from) * FOREST_METRE,
      floor: floor * FOREST_METRE,
      height: forest.pitch * FOREST_METRE,
    }))
  }),
  ...bookWidths.forest,
  clearance: bookShape.clearance,
  front: forest.front * FOREST_METRE,
  line: forest.line * FOREST_METRE,
  areas: [
    inUnits(-forest.side, -forest.inner, 1, forest.top),
    inUnits(forest.inner, forest.side, 1, forest.top),
    inUnits(-forest.inner, forest.inner, 1.97, forest.top),
  ],
  whole: inUnits(-forest.side, forest.side, forest.bottom, forest.top),
}

const shelvings: Readonly<Record<RoomName, Shelving>> = { winter: winterShelving, forest: forestShelving }

/** Gives the bookcase of a room. In: its name. Out: the bookcase. Effects: none. */
export function shelvingOf(room: RoomName): Shelving {
  return shelvings[room]
}

/**
 * Finds the shelf and the place of a point.
 * In: the bookcase, the middle of a book in the room. Out: the nearest
 * shelf, and the middle of the book along it. Effects: none.
 */
export function placeAt({ shelves }: Shelving, x: number, y: number): { row: number; middle: number } {
  const past = (value: number, from: number, size: number) => Math.max(from - value, 0, value - from - size)
  const far = ({ left, length, floor, height }: Shelf) => Math.hypot(past(x, left, length), past(y, floor, height))
  const row = shelves.reduce((best, shelf, i) => {
    const nearest = shelves[best]
    return nearest && far(shelf) < far(nearest) ? i : best
  }, 0)
  return { row, middle: x - (shelves[row]?.left ?? 0) }
}

/**
 * Finds the next shelf above or below, or beside, for the keyboard.
 * In: the bookcase, the shelf left, a point along the room, and the way: to
 * the right (1) or to the left (-1), down (1) or up (-1). Out: the shelf
 * nearest to this point that way, or undefined when there is none.
 * Effects: none.
 */
export function shelfBeside(
  { shelves }: Shelving,
  row: number,
  x: number,
  way: { right: number; down: number },
): number | undefined {
  const from = shelves[row]
  if (!from) {
    return undefined
  }
  const that = shelves
    .map((shelf, i) => ({ shelf, i }))
    .filter(({ shelf, i }) => {
      if (way.down !== 0) {
        return (from.floor - shelf.floor) * way.down > 0
      }
      return i !== row && shelf.floor === from.floor && (shelf.left - from.left) * way.right > 0
    })
    .map(({ shelf, i }) => ({
      i,
      rise: Math.abs(shelf.floor - from.floor),
      aside: Math.max(shelf.left - x, 0, x - shelf.left - shelf.length),
    }))
    .sort((a, b) => a.rise - b.rise || a.aside - b.aside)
  return that[0]?.i
}
