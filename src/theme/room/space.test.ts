import { describe, expect, it } from 'vitest'
import { createBook } from '../../domain/book'
import { motion } from './look'
import { booksInCase, chosenPlaces, hasRoomInCase, placesInCase, scrollSpeed, tagSide } from './space'

/** Builds the books of a year. In: how many. Out: the books. Effects: none. */
const year = (count: number) =>
  Array.from({ length: count }, (_, i) =>
    createBook({ title: `Livre ${i}`, authors: [], pageCount: 400, status: 'lu' }, `b${i}`, '2026-01-01T10:00:00.000Z'),
  )

describe('the 3D bookcase', () => {
  it('has room for about 70 books of 400 pages', () => {
    expect(booksInCase(year(60), 'winter')).toHaveLength(60)
    const inside = booksInCase(year(100), 'winter').length
    expect(inside).toBeGreaterThan(60)
    expect(inside).toBeLessThan(80)
  })

  it('has room for about 120 books around the window of the forest', () => {
    const inside = booksInCase(year(200), 'forest').length
    expect(inside).toBeGreaterThan(112)
    expect(inside).toBeLessThan(132)
  })

  it('saves places that lead back to the same shelves, in the forest too', () => {
    const places = placesInCase(year(120), 'forest')
    expect(new Set(places.map(({ shelf }) => shelf)).size).toBe(9)
    const saved = year(120).map((book, i) => ({ ...book, ...places[i] }))
    expect(placesInCase(saved, 'forest').map(({ shelf }) => shelf)).toEqual(places.map(({ shelf }) => shelf))
  })

  it('gives the place of each book in it, to be saved', () => {
    const places = placesInCase(year(100), 'winter')
    expect(places.map(({ id }) => id)).toEqual(booksInCase(year(100), 'winter').map(({ id }) => id))
    expect(places[0]).toMatchObject({ id: 'b0', shelf: 0, shelfPlace: 0 })
    expect(places.every(({ shelfPlace }) => shelfPlace >= 0 && shelfPlace <= 1)).toBe(true)
    expect(chosenPlaces([], [], 'winter')).toEqual([])
  })

  it('leaves the place of a book taken out to the one chosen', () => {
    const books = year(100)
    expect(hasRoomInCase(books, 'b99', 'winter')).toBe(false)
    const kept = placesInCase(books, 'winter').filter(({ id }) => id !== 'b10')
    const after = books.map((book) => ({ ...book, ...(kept.find(({ id }) => id === book.id) ?? { shelfOut: true as const }) }))
    expect(booksInCase(after, 'winter')).toHaveLength(kept.length)
    expect(placesInCase(after, 'winter')).toEqual(kept)
    expect(hasRoomInCase(after, 'b99', 'winter')).toBe(true)
    const back = after.map(({ shelfOut, ...book }) => (book.id === 'b99' || !shelfOut ? book : { ...book, shelfOut }))
    expect(booksInCase(back, 'winter').map(({ id }) => id)).toContain('b99')
    expect(hasRoomInCase(back, 'b10', 'winter')).toBe(false)
  })
})

describe('the camera along the shelves', () => {
  it('stays still while the mouse is away from the top and the bottom', () => {
    for (const y of [0, 0.5, -0.5, 1 - motion.edge, motion.edge - 1]) {
      expect(scrollSpeed(y)).toBe(0)
    }
  })

  it('goes faster toward the edge, up or down', () => {
    expect(scrollSpeed(1)).toBeCloseTo(motion.scroll)
    expect(scrollSpeed(-1)).toBeCloseTo(-motion.scroll)
    expect(scrollSpeed(1 - motion.edge / 2)).toBeCloseTo(motion.scroll / 2)
    expect(scrollSpeed(3)).toBeCloseTo(motion.scroll) // a book dragged out of the window
  })
})

describe('the side of the paper tag', () => {
  it('only changes when there is no more room', () => {
    expect(tagSide('above', { above: true, under: true })).toBe('above')
    expect(tagSide('under', { above: true, under: true })).toBe('under')
    expect(tagSide('above', { above: false, under: true })).toBe('under')
    expect(tagSide('under', { above: true, under: false })).toBe('above')
    expect(tagSide('above', { above: false, under: false })).toBe('above')
  })
})
