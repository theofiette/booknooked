import { describe, expect, it } from 'vitest'
import { createBook } from '../../domain/book'
import { booksInCase, chosenPlaces, hasRoomInCase, placesInCase } from './space'

/** Builds the books of a year. In: how many. Out: the books. Effects: none. */
const year = (count: number) =>
  Array.from({ length: count }, (_, i) =>
    createBook({ title: `Livre ${i}`, authors: [], pageCount: 400, status: 'lu' }, `b${i}`, '2026-01-01T10:00:00.000Z'),
  )

describe('the 3D bookcase', () => {
  it('has room for about 70 books of 400 pages', () => {
    expect(booksInCase(year(60))).toHaveLength(60)
    const inside = booksInCase(year(100)).length
    expect(inside).toBeGreaterThan(60)
    expect(inside).toBeLessThan(80)
  })

  it('gives the place of each book in it, to be saved', () => {
    const places = placesInCase(year(100))
    expect(places.map(({ id }) => id)).toEqual(booksInCase(year(100)).map(({ id }) => id))
    expect(places[0]).toMatchObject({ id: 'b0', shelf: 0, shelfPlace: 0 })
    expect(places.every(({ shelfPlace }) => shelfPlace >= 0 && shelfPlace <= 1)).toBe(true)
    expect(chosenPlaces([], [])).toEqual([])
  })

  it('leaves the place of a book taken out to the one chosen', () => {
    const books = year(100)
    expect(hasRoomInCase(books, 'b99')).toBe(false)
    const kept = placesInCase(books).filter(({ id }) => id !== 'b10')
    const after = books.map((book) => ({ ...book, ...(kept.find(({ id }) => id === book.id) ?? { shelfOut: true as const }) }))
    expect(booksInCase(after)).toHaveLength(kept.length)
    expect(placesInCase(after)).toEqual(kept)
    expect(hasRoomInCase(after, 'b99')).toBe(true)
    const back = after.map(({ shelfOut, ...book }) => (book.id === 'b99' || !shelfOut ? book : { ...book, shelfOut }))
    expect(booksInCase(back).map(({ id }) => id)).toContain('b99')
    expect(hasRoomInCase(back, 'b10')).toBe(false)
  })
})
