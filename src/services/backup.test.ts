import { afterEach, describe, expect, it, vi } from 'vitest'
import type { BackupFile, Book, Goal } from '../domain/types'
import { backupFileName, buildBackup, downloadBackup, InvalidBackupError, parseBackup, safetyCopyFileName } from './backup'

const book: Book = {
  id: 'b1',
  googleBooksId: 'g1',
  title: 'Les Fiancés de l’hiver',
  authors: ['Christelle Dabos'],
  pageCount: 528,
  status: 'lu',
  rating: 4.5,
  startDate: '2026-12-01',
  endDate: '2026-12-20',
  tagIds: ['t1', 't2'],
  plannedFor: '2026-12',
  sagaId: 's1',
  volume: 1.5,
  libraries: 'Médiathèque Marguerite Duras',
  shelf: 0,
  shelfPlace: 0.25,
  shelfPose: 'lying',
  shelfLevel: 1,
  sheet: {
    summary: 'Résumé',
    papers: [
      { id: 's1', title: 'Personnages', blocks: [{ id: 'first', text: 'Ophélie' }] },
      {
        id: 'review',
        title: 'Avis',
        blocks: [
          { id: 'first', text: 'Avis « génial » 💛' },
          { id: 'b2', text: 'Suite', place: { x: 0.5, y: 24, width: 0.5, level: 1, angle: -12.5 } },
        ],
      },
    ],
    images: [{ id: 'i1', caption: 'Pemberley' }],
    places: { review: { x: 0.1, y: 20, width: 0.5, height: 80, level: 2 }, 'tag:t1': { x: 0, y: 0, level: 3 } },
    looks: { review: { color: 'pink', paper: 'grid', fastener: 'pin' }, i1: {} },
  },
  createdAt: '2026-12-21T10:00:00.000Z',
  updatedAt: '2026-12-22T10:00:00.000Z',
}

const goal: Goal = {
  id: 'g1',
  count: 1,
  period: 'month',
  language: 'en',
  startMonth: '2026-12',
  createdAt: '2026-12-24T10:00:00.000Z',
}

/** Builds a valid backup with one book. */
function validBackup(): BackupFile {
  return buildBackup(
    {
      books: [book],
      tagCategories: [{ id: 'c1', name: 'Genre', color: 'pink', shape: 'circle', order: 0 }],
      tags: [
        { id: 't1', name: 'Fantasy', categoryId: 'c1' },
        { id: 't2', name: 'Coup de cœur', color: 'mint', shape: 'star' },
      ],
      images: [{ id: 'i1', bookId: 'b1', dataUrl: 'data:image/jpeg;base64,AAAA' }],
      sagas: [{ id: 's1', name: 'La Passe-miroir', total: 4 }],
      goals: [goal],
    },
    new Date('2026-12-22T12:00:00Z'),
  )
}

/** Parses a value after turning it into JSON text. */
const parse = (value: unknown) => parseBackup(JSON.stringify(value))

describe('buildBackup', () => {
  it('writes the app, the schema version, the date and the six tables only', () => {
    const backup = validBackup()
    expect(backup).toMatchObject({
      app: 'booknooked',
      schemaVersion: 3,
      exportedAt: '2026-12-22T12:00:00.000Z',
    })
    expect(Object.keys(backup).sort()).toEqual([
      'app',
      'books',
      'exportedAt',
      'goals',
      'images',
      'sagas',
      'schemaVersion',
      'tagCategories',
      'tags',
    ])
  })
})

describe('backupFileName', () => {
  it('uses the local date, on two digits', () => {
    expect(backupFileName(new Date(2027, 0, 5, 23, 30))).toBe('booknooked-2027-01-05.json')
  })
})

describe('parseBackup', () => {
  it('reads back exactly what was exported', () => {
    expect(parse(validBackup())).toEqual(validBackup())
  })

  it('reads back a goal of each kind', () => {
    const base = { year: 2026, createdAt: goal.createdAt }
    const goals: Goal[] = [
      goal,
      { ...base, id: 'g2', kind: 'book', bookId: 'b1' },
      { ...goal, id: 'g5', name: 'Mon défi' },
      { ...base, id: 'g6', kind: 'book', bookId: 'b1', name: 'Enfin', order: 2 },
      { ...base, id: 'g3', kind: 'list', name: 'Classiques', bookIds: ['b1', 'gone'] },
      { ...base, id: 'g4', kind: 'boxes', name: 'Défis', boxes: [{ id: 'a', text: 'Relire', done: true }] },
    ]
    expect(parse({ ...validBackup(), goals }).goals).toEqual(goals)
  })

  it('reads back a book taken out of the bookcase', () => {
    const out: Book = { ...book, id: 'b2', shelfOut: true }
    expect(parse({ ...validBackup(), books: [book, out] }).books[1]).toEqual(out)
  })

  it('accepts an empty library, and a book whose tag no longer exists', () => {
    expect(parse({ ...validBackup(), books: [], tagCategories: [], tags: [] }).books).toEqual([])
    expect(parse({ ...validBackup(), tags: [] }).books).toHaveLength(1)
  })

  it.each([
    ['text that is not JSON', '{ oops'],
    ['an empty file', ''],
    ['a JSON list', '[]'],
    ['null', 'null'],
  ])('refuses %s', (_name, text) => {
    expect(() => parseBackup(text)).toThrow(InvalidBackupError)
  })

  it.each<[string, object]>([
    ['another app', { app: 'other' }],
    ['a newer schema version', { schemaVersion: 4 }],
    ['an unreadable date', { exportedAt: 'yesterday' }],
    ['a missing table', { tags: undefined }],
    ['a missing table of sagas', { sagas: undefined }],
    ['a saga without a name', { sagas: [{ id: 's1', name: '' }] }],
    ['a saga without any volume', { sagas: [{ id: 's1', name: 'X', total: 0 }] }],
    ['a goal of zero books', { goals: [{ ...goal, count: 0 }] }],
    ['a goal of negative rank', { goals: [{ ...goal, order: -1 }] }],
    ['a goal whose title is not a text', { goals: [{ ...goal, name: 3 }] }],
    ['a goal over an unknown period', { goals: [{ ...goal, period: 'week' }] }],
    ['a goal without a first month', { goals: [{ ...goal, startMonth: '2026' }] }],
    ['a goal of an unknown kind', { goals: [{ id: 'g', kind: 'pages', year: 2026, createdAt: goal.createdAt }] }],
    ['a goal of one book without a book', { goals: [{ id: 'g', kind: 'book', year: 2026, createdAt: goal.createdAt }] }],
    ['a list without a year', { goals: [{ id: 'g', kind: 'list', name: 'X', bookIds: [], createdAt: goal.createdAt }] }],
    [
      'a box neither ticked nor empty',
      { goals: [{ id: 'g', kind: 'boxes', year: 2026, name: 'X', boxes: [{ id: 'a', text: 'A' }], createdAt: goal.createdAt }] },
    ],
    ['an unknown shape', { tags: [{ id: 't1', name: 'X', color: 'pink', shape: 'heart' }] }],
    ['a category without a name', { tagCategories: [{ id: 'c1', color: 'pink', shape: 'star', order: 0 }] }],
    ['a picture that is a web address', { images: [{ id: 'i1', bookId: 'b1', dataUrl: 'https://example.com/a.jpg' }] }],
    ['two books with the same id', { books: [book, book] }],
  ])('refuses %s', (_name, change) => {
    expect(() => parse({ ...validBackup(), ...change })).toThrow(InvalidBackupError)
  })

  it.each<[string, object]>([
    ['an unknown status', { status: 'perdu' }],
    ['an impossible rating', { rating: 7 }],
    ['a reading date that does not exist', { endDate: '2026-02-30' }],
    ['a missing title', { title: undefined }],
    ['a negative position', { queuePosition: -1 }],
    ['an impossible month', { plannedFor: '2026-13' }],
    ['an invalid volume number', { volume: 1.25 }],
    ['a negative shelf', { shelf: -1 }],
    ['an unknown way to put a book on its shelf', { shelfPose: 'upside down' }],
    ['a wrong mark of a book out of the bookcase', { shelfOut: 'yes' }],
    ['a negative level in a pile', { shelfLevel: -1 }],
    ['a place outside its shelf', { shelf: 0, shelfPlace: 1.2 }],
    ['a row that is not whole', { bandRow: 1.5 }],
    ['authors that are not texts', { authors: [3] }],
    ['a missing reading sheet', { sheet: null }],
    ['an angle that is not a number', { sheet: { ...book.sheet, places: { review: { x: 0, y: 0, level: 1, angle: '90' } } } }],
    ['a place that is not a number', { sheet: { ...book.sheet, places: { review: { x: 'left', y: 0, level: 1 } } } }],
    ['a former end that is not a day', { formerEndDate: '2026-02-30' }],
    ['an unknown fastener', { sheet: { ...book.sheet, looks: { review: { fastener: 'glue' } } } }],
    ['an unknown paper', { sheet: { ...book.sheet, looks: { review: { paper: 'silk' } } } }],
    ['a sheet without papers', { sheet: { ...book.sheet, papers: undefined } }],
    ['the same paper twice', { sheet: { ...book.sheet, papers: [...book.sheet.papers, ...book.sheet.papers] } }],
    ['an invalid block', { sheet: { ...book.sheet, papers: [{ id: 'p', title: 'P', blocks: ['text'] }] } }],
    [
      'the same block twice',
      { sheet: { ...book.sheet, papers: [{ id: 'p', title: 'P', blocks: [{ id: 'a', text: '' }, { id: 'a', text: '' }] }] } },
    ],
  ])('refuses the whole file for one book with %s', (_name, change) => {
    const books = [book, { ...book, id: 'b2', ...change }]
    expect(() => parse({ ...validBackup(), books })).toThrow(InvalidBackupError)
  })
})

describe('older backups', () => {
  /** The same book as a version 1 file wrote it (without its second block). */
  const oldSheet = {
    summary: 'Résumé',
    review: 'Avis « génial » 💛',
    quotes: [],
    customSections: [{ id: 's1', title: 'Personnages', content: 'Ophélie' }],
    images: book.sheet.images,
    places: book.sheet.places,
    looks: book.sheet.looks,
    sectionOrder: ['s1', 'review'],
    removedSections: ['quotes'],
  }
  const parseOld = (change: object) =>
    parse({ ...validBackup(), schemaVersion: 1, books: [{ ...book, sheet: oldSheet, ...change }] })

  it('turns the sections of a version 1 file into papers and blocks', () => {
    const backup = parseOld({})
    expect(backup.schemaVersion).toBe(3)
    const [people, review] = book.sheet.papers
    expect(backup.books).toEqual([
      { ...book, sheet: { ...book.sheet, papers: [people, { ...review, blocks: [review?.blocks[0]] }] } },
    ])
  })

  it.each<[string, object]>([
    ['an unknown deleted section', { removedSections: ['tags'] }],
    ['an invalid quote', { quotes: ['text'] }],
    ['a missing opinion', { review: undefined }],
  ])('refuses a version 1 file with %s', (_name, change) => {
    expect(() => parseOld({ sheet: { ...oldSheet, ...change } })).toThrow(InvalidBackupError)
  })

  it('reads a version 2 file, without sagas nor goals', () => {
    const old = { ...validBackup(), sagas: undefined, goals: undefined }
    expect(parse({ ...old, schemaVersion: 2 })).toEqual({ ...validBackup(), sagas: [], goals: [] })
  })

  it('reads a file saved before pictures existed', () => {
    expect(parse({ ...validBackup(), images: undefined }).images).toEqual([])
  })

  it('accepts a fastener no longer offered', () => {
    const books = [{ ...book, sheet: { ...book.sheet, looks: { review: { fastener: 'ribbon' } } } }]
    expect(parse({ ...validBackup(), books }).books).toEqual(books)
  })

  it('drops the hearts, which no longer exist', () => {
    expect(parseOld({ favorite: true }).books[0]).not.toHaveProperty('favorite')
  })
})

describe('downloadBackup', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('downloads the backup under the given name, then frees its address', async () => {
    vi.useFakeTimers()
    const link = { href: '', download: '', click: vi.fn() }
    vi.stubGlobal('document', { createElement: () => link })
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x')
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined)
    downloadBackup(validBackup(), 'booknooked-2026-12-22.json')
    expect(link).toMatchObject({ href: 'blob:x', download: 'booknooked-2026-12-22.json' })
    expect(link.click).toHaveBeenCalledOnce()
    const blob = create.mock.calls[0]?.[0] as Blob
    expect(parseBackup(await blob.text())).toEqual(validBackup())
    vi.runAllTimers()
    expect(revoke).toHaveBeenCalledWith('blob:x')
  })
})

describe('safetyCopyFileName', () => {
  it('has a name of its own, with the date', () => {
    expect(safetyCopyFileName(new Date(2026, 11, 31, 10))).toBe('booknooked-avant-v2-2026-12-31.json')
  })
})
