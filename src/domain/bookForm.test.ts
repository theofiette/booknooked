import { describe, expect, it } from 'vitest'
import {
  bookFormFromSource,
  bookFormToInput,
  bookInputFromSource,
  emptyBookForm,
  parseAuthors,
  parsePageCount,
  validateBookForm,
} from './bookForm'

describe('emptyBookForm', () => {
  it('starts empty with the default status voulu', () => {
    const values = emptyBookForm()
    expect(values.title).toBe('')
    expect(values.googleBooksId).toBeUndefined()
    expect(values.status).toBe('voulu')
  })
})

describe('bookFormFromSource', () => {
  it('prefills every field from a search result', () => {
    const values = bookFormFromSource({
      googleBooksId: 'g1',
      title: 'Good Omens',
      authors: ['Terry Pratchett', 'Neil Gaiman'],
      coverUrl: 'https://books.google.com/x.jpg',
      pageCount: 412,
      language: 'en',
      publishedDate: '1990',
      description: 'Armageddon.',
    })
    expect(values).toEqual({
      googleBooksId: 'g1',
      title: 'Good Omens',
      authors: 'Terry Pratchett, Neil Gaiman',
      coverUrl: 'https://books.google.com/x.jpg',
      pageCount: '412',
      language: 'en',
      publishedDate: '1990',
      description: 'Armageddon.',
      status: 'voulu',
    })
  })

  it('leaves missing fields empty', () => {
    const values = bookFormFromSource({ title: 'Dune', authors: [] })
    expect(values.authors).toBe('')
    expect(values.pageCount).toBe('')
    expect(values.coverUrl).toBe('')
  })
})

describe('parseAuthors', () => {
  it('splits on commas and drops blanks', () => {
    expect(parseAuthors(' A ,B,, ')).toEqual(['A', 'B'])
    expect(parseAuthors('')).toEqual([])
  })
})

describe('parsePageCount', () => {
  it('reads positive whole numbers', () => {
    expect(parsePageCount(' 320 ')).toBe(320)
  })
  it('returns undefined for an empty field', () => {
    expect(parsePageCount('  ')).toBeUndefined()
  })
  it('returns null for invalid values', () => {
    expect(parsePageCount('0')).toBeNull()
    expect(parsePageCount('-3')).toBeNull()
    expect(parsePageCount('12.5')).toBeNull()
    expect(parsePageCount('abc')).toBeNull()
  })
})

describe('validateBookForm', () => {
  it('requires a title', () => {
    expect(validateBookForm({ ...emptyBookForm(), title: '  ' }).title).toBeTruthy()
    expect(validateBookForm({ ...emptyBookForm(), title: 'Dune' })).toEqual({})
  })
  it('rejects an invalid page count', () => {
    expect(validateBookForm({ ...emptyBookForm(), title: 'Dune', pageCount: 'x' }).pageCount).toBeTruthy()
  })
})

describe('bookFormToInput', () => {
  it('trims texts, splits authors and drops empty fields', () => {
    const input = bookFormToInput({
      ...emptyBookForm(),
      title: '  Dune ',
      authors: 'Frank Herbert',
      pageCount: '600',
      language: ' FR ',
      status: 'a_lire',
    })
    expect(input).toEqual({
      googleBooksId: undefined,
      title: 'Dune',
      authors: ['Frank Herbert'],
      coverUrl: undefined,
      pageCount: 600,
      language: 'fr',
      publishedDate: undefined,
      description: undefined,
      status: 'a_lire',
    })
  })

  it('keeps the Google Books id of a prefilled form', () => {
    const values = bookFormFromSource({ googleBooksId: 'g1', title: 'X', authors: [] })
    expect(bookFormToInput(values).googleBooksId).toBe('g1')
  })
})

describe('bookInputFromSource', () => {
  it('saves a search result as is, with the status voulu', () => {
    expect(
      bookInputFromSource({
        googleBooksId: 'g1',
        title: ' Dune ',
        authors: ['Frank Herbert'],
        language: 'FR',
        pageCount: 800,
      }),
    ).toEqual({
      googleBooksId: 'g1',
      title: 'Dune',
      authors: ['Frank Herbert'],
      coverUrl: undefined,
      pageCount: 800,
      language: 'fr',
      publishedDate: undefined,
      description: undefined,
      status: 'voulu',
    })
  })
})
