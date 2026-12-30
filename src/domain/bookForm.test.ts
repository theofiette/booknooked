import { describe, expect, it } from 'vitest'
import { createBook } from './book'
import {
  bookFormFromBook,
  bookFormToChanges,
  bookFormFromSource,
  bookFormToInput,
  bookInputFromSource,
  emptyBookForm,
  parseAuthors,
  parsePageCount,
  validateBookForm,
} from './bookForm'

describe('emptyBookForm', () => {
  it('starts empty with the default status a_lire', () => {
    const values = emptyBookForm()
    expect(values.title).toBe('')
    expect(values.googleBooksId).toBeUndefined()
    expect(values.status).toBe('a_lire')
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
      status: 'a_lire',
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
    expect(validateBookForm({ ...emptyBookForm(), title: '  ' }, '2026-12-30').title).toBeTruthy()
    expect(validateBookForm({ ...emptyBookForm(), title: 'Dune' }, '2026-12-30')).toEqual({})
  })
  it('rejects the end of a book read that is still to come', () => {
    const read = { ...emptyBookForm(), title: 'A', status: 'lu', endDate: '2026-12-31' } as const
    expect(validateBookForm(read, '2026-12-30').endDate).toBeDefined()
    expect(validateBookForm(read, '2026-12-31')).toEqual({})
    expect(validateBookForm({ ...read, status: 'a_lire' }, '2026-12-30')).toEqual({})
  })

  it('rejects an invalid page count', () => {
    expect(validateBookForm({ ...emptyBookForm(), title: 'Dune', pageCount: 'x' }, '2026-12-30').pageCount).toBeTruthy()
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
  it('saves a search result as is, with the status a_lire', () => {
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
      status: 'a_lire',
    })
  })

  it('takes the status chosen above the results', () => {
    expect(bookInputFromSource({ title: 'Dune', authors: [] }, 'lu').status).toBe('lu')
  })

  it('keeps the last day of a book already read, once it is fully typed', () => {
    const dune = { title: 'Dune', authors: [] }
    expect(bookInputFromSource(dune, 'lu', '2026-03-15').endDate).toBe('2026-03-15')
    expect(bookInputFromSource(dune, 'lu', '0202-03-15').endDate).toBeUndefined()
    expect(bookInputFromSource(dune, 'lu', '').endDate).toBeUndefined()
    expect(bookInputFromSource(dune, 'a_lire', '2026-03-15').endDate).toBeUndefined()
  })
})

describe('bookFormFromBook / bookFormToChanges', () => {
  const book = createBook(
    {
      googleBooksId: 'g1',
      title: 'Fourth Wing',
      authors: ['Rebecca Yarros'],
      pageCount: 512,
      language: 'en',
      status: 'lu',
    },
    'b1',
    '2026-12-21T00:00:00.000Z',
  )

  it('fills the form with the book, missing fields as empty texts', () => {
    const values = bookFormFromBook(book)
    expect(values).toMatchObject({
      googleBooksId: 'g1',
      title: 'Fourth Wing',
      authors: 'Rebecca Yarros',
      pageCount: '512',
      language: 'en',
      coverUrl: '',
      description: '',
      status: 'lu',
    })
  })

  it('turns the edited form into changes, emptied fields becoming undefined', () => {
    const values = { ...bookFormFromBook(book), title: ' Onyx Storm ', pageCount: '', authors: 'A, B' }
    const changes = bookFormToChanges(values)
    expect(changes.title).toBe('Onyx Storm')
    expect(changes.authors).toEqual(['A', 'B'])
    expect('pageCount' in changes).toBe(true)
    expect(changes.pageCount).toBeUndefined()
    expect(changes.language).toBe('en')
    expect('status' in changes).toBe(false)
    expect('googleBooksId' in changes).toBe(false)
  })
})
