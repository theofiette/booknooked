import { describe, expect, it } from 'vitest'
import { placeAt, shelfBeside, shelvingOf } from './shelving'

const winter = shelvingOf('winter')
const forest = shelvingOf('forest')

/** The middle of a shelf, a little over its floor. In: a bookcase, the number of the shelf. Out: the point. Effects: none. */
const inside = ({ shelves }: typeof winter, row: number): [number, number] => {
  const shelf = shelves[row]
  return shelf ? [shelf.left + shelf.length / 2, shelf.floor + 0.3] : [0, 0]
}

describe('the shelves of the rooms', () => {
  it('are four in the winter room, nine in the forest', () => {
    expect(winter.shelves).toHaveLength(4)
    expect(forest.shelves).toHaveLength(9)
  })

  it('are each found from a point in it', () => {
    for (const shelving of [winter, forest]) {
      shelving.shelves.forEach(({ length }, row) => {
        const found = placeAt(shelving, ...inside(shelving, row))
        expect(found.row).toBe(row)
        expect(found.middle).toBeCloseTo(length / 2)
      })
    }
  })

  it('give the nearest one from a point outside', () => {
    expect(placeAt(winter, 0, 99).row).toBe(0)
    expect(placeAt(winter, 0, -99).row).toBe(3)
    expect(placeAt(forest, -99, 0).row).toBe(7) // bottom of the left column
    expect(placeAt(forest, 0, 5).row).toBe(1) // on the window, near its top: the long shelf
  })
})

describe('shelfBeside', () => {
  it('goes up and down the winter bookcase, and nowhere sideways', () => {
    expect(shelfBeside(winter, 0, 0, { right: 0, down: 1 })).toBe(1)
    expect(shelfBeside(winter, 0, 0, { right: 0, down: -1 })).toBeUndefined()
    expect(shelfBeside(winter, 1, 0, { right: 1, down: 0 })).toBeUndefined()
  })

  it('stays in its column in the forest, and goes over the window sideways', () => {
    expect(shelfBeside(forest, 0, -3, { right: 0, down: 1 })).toBe(3)
    expect(shelfBeside(forest, 2, 3, { right: 0, down: 1 })).toBe(4)
    expect(shelfBeside(forest, 0, -2.4, { right: 1, down: 0 })).toBe(1)
    expect(shelfBeside(forest, 1, 2, { right: 1, down: 0 })).toBe(2)
    expect(shelfBeside(forest, 3, -2.4, { right: 1, down: 0 })).toBe(4)
    expect(shelfBeside(forest, 1, 1.9, { right: 0, down: 1 })).toBe(4) // the nearest column
  })
})
