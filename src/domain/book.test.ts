import { describe, expect, it } from 'vitest'
import { applyBookChanges, createBook, emptyReadingSheet, publicationDate, publicationYear, removeUndefined } from './book'

const NOW = '2026-12-21T10:00:00.000Z'
const LATER = '2026-12-22T10:00:00.000Z'

describe('createBook', () => {
  it('fills the defaults: a_lire, no tags, empty sheet', () => {
    const book = createBook({ title: 'Fourth Wing', authors: ['Rebecca Yarros'] }, 'id-1', NOW)
    expect(book).toEqual({
      id: 'id-1',
      title: 'Fourth Wing',
      authors: ['Rebecca Yarros'],
      status: 'a_lire',
      tagIds: [],
      sheet: emptyReadingSheet(),
      createdAt: NOW,
      updatedAt: NOW,
    })
  })

  it('leaves absent optional fields really absent', () => {
    const book = createBook({ title: 'A', authors: [] }, 'id', NOW)
    expect('rating' in book).toBe(false)
    expect('googleBooksId' in book).toBe(false)
    expect('queuePosition' in book).toBe(false)
  })

  it('keeps the given fields and drops duplicate tags', () => {
    const book = createBook(
      { title: 'A', authors: ['X'], status: 'lu', rating: 4.5, tagIds: ['t1', 't1', 't2'], language: 'en' },
      'id',
      NOW,
    )
    expect(book.status).toBe('lu')
    expect(book.rating).toBe(4.5)
    expect(book.tagIds).toEqual(['t1', 't2'])
    expect(book.language).toBe('en')
  })
})

describe('applyBookChanges', () => {
  const base = createBook({ title: 'A', authors: ['X'], rating: 3 }, 'id', NOW)

  it('applies changes and refreshes updatedAt only', () => {
    const updated = applyBookChanges(base, { title: 'B', rating: 4 }, LATER)
    expect(updated.title).toBe('B')
    expect(updated.rating).toBe(4)
    expect(updated.createdAt).toBe(NOW)
    expect(updated.updatedAt).toBe(LATER)
  })

  it('removes a field set to undefined', () => {
    const updated = applyBookChanges(base, { rating: undefined }, LATER)
    expect('rating' in updated).toBe(false)
  })

  it('does not modify the original book', () => {
    applyBookChanges(base, { title: 'B' }, LATER)
    expect(base.title).toBe('A')
  })
})

describe('removeUndefined', () => {
  it('keeps falsy values that are not undefined', () => {
    expect(removeUndefined({ a: 0, b: '', c: false, d: null, e: undefined })).toEqual({
      a: 0,
      b: '',
      c: false,
      d: null,
    })
  })
})

describe('publicationYear', () => {
  it('keeps the year of full or partial dates', () => {
    expect(publicationYear('2013-06-06')).toBe('2013')
    expect(publicationYear('2023')).toBe('2023')
  })
  it('returns undefined without a year', () => {
    expect(publicationYear(undefined)).toBeUndefined()
    expect(publicationYear('inconnue')).toBeUndefined()
  })
})

describe('publicationDate', () => {
  it('writes full and partial dates in French, and leaves any other text', () => {
    expect(['2019-05-02', '2013-06', '2013', '2013-13-40', 'vers 1900'].map(publicationDate)).toEqual([
      '2 mai 2019',
      'juin 2013',
      '2013',
      '2013-13-40',
      'vers 1900',
    ])
  })
})
