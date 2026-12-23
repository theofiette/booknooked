import { describe, expect, it } from 'vitest'
import { createBook } from './book'
import { dropPreview, moveBook, moveId, positionUpdates, timelineColumns, zoneOf } from './timeline'
import type { Book, BookStatus } from './types'

function book(id: string, status: BookStatus, createdAt: string, position?: number): Book {
  const b = createBook({ title: id, authors: [], status }, id, createdAt)
  if (position === undefined) {
    return b
  }
  return status === 'voulu' ? { ...b, wantedPosition: position } : { ...b, queuePosition: position }
}

const library = [
  book('w-old', 'voulu', '2026-01-01'),
  book('q1', 'a_lire', '2026-01-02', 1),
  book('read', 'lu', '2026-01-03'),
  book('q0', 'a_lire', '2026-01-04', 0),
  book('w-new', 'voulu', '2026-01-05'),
  book('reading', 'en_cours', '2026-01-06'),
]

describe('timelineColumns', () => {
  it('orders the queue by position and the wanted books newest first', () => {
    expect(timelineColumns(library)).toEqual({ queue: ['q0', 'q1'], wanted: ['w-new', 'w-old'] })
  })

  it('puts queued books without a position last, oldest first', () => {
    const books = [book('b', 'a_lire', '2026-02-01'), book('a', 'a_lire', '2026-01-01'), book('p', 'a_lire', '2026-03-01', 0)]
    expect(timelineColumns(books).queue).toEqual(['p', 'a', 'b'])
  })

  it('gives two empty lists for an empty library', () => {
    expect(timelineColumns([])).toEqual({ queue: [], wanted: [] })
  })
})

describe('zoneOf', () => {
  const columns = timelineColumns(library)
  it('finds the list of a book', () => {
    expect(zoneOf(columns, 'q1')).toBe('queue')
    expect(zoneOf(columns, 'w-old')).toBe('wanted')
    expect(zoneOf(columns, 'read')).toBeUndefined()
  })
})

describe('moveId', () => {
  it('moves an id down and up', () => {
    expect(moveId(['a', 'b', 'c'], 'a', 2)).toEqual(['b', 'c', 'a'])
    expect(moveId(['a', 'b', 'c'], 'c', 0)).toEqual(['c', 'a', 'b'])
  })

  it('inserts a new id at the index', () => {
    expect(moveId(['a', 'b'], 'x', 1)).toEqual(['a', 'x', 'b'])
  })

  it('clamps the index to the list', () => {
    expect(moveId(['a', 'b'], 'x', 9)).toEqual(['a', 'b', 'x'])
    expect(moveId(['a', 'b'], 'x', -3)).toEqual(['x', 'a', 'b'])
  })

  it('does not change its input', () => {
    const ids = ['a', 'b']
    moveId(ids, 'a', 1)
    expect(ids).toEqual(['a', 'b'])
  })
})

describe('timelineColumns with wanted positions', () => {
  it('orders wanted books by position, those without one after, newest first', () => {
    const books = [
      book('old', 'voulu', '2026-01-01'),
      book('second', 'voulu', '2026-01-02', 1),
      book('new', 'voulu', '2026-01-03'),
      book('first', 'voulu', '2026-01-04', 0),
    ]
    expect(timelineColumns(books).wanted).toEqual(['first', 'second', 'new', 'old'])
  })
})

describe('moveBook', () => {
  const columns = timelineColumns(library)

  it('brings a wanted book into the queue at the index', () => {
    expect(moveBook(columns, 'w-old', 'queue', 1)).toEqual({ queue: ['q0', 'w-old', 'q1'], wanted: ['w-new'] })
  })

  it('reorders the queue', () => {
    expect(moveBook(columns, 'q0', 'queue', 1)).toEqual({ queue: ['q1', 'q0'], wanted: ['w-new', 'w-old'] })
  })

  it('sends a queued book to the wanted list at the index', () => {
    expect(moveBook(columns, 'q1', 'wanted', 1)).toEqual({ queue: ['q0'], wanted: ['w-new', 'q1', 'w-old'] })
  })

  it('reorders the wanted list', () => {
    expect(moveBook(columns, 'w-old', 'wanted', 0)).toEqual({ queue: ['q0', 'q1'], wanted: ['w-old', 'w-new'] })
  })
})

describe('positionUpdates', () => {
  it('gives only the positions that change', () => {
    const saved: Record<string, number | undefined> = { a: 0, b: 2, c: undefined }
    expect(positionUpdates(['a', 'b', 'c'], (id) => saved[id])).toEqual([
      { id: 'b', position: 1 },
      { id: 'c', position: 2 },
    ])
  })

  it('changes nothing when positions are already 0, 1, 2', () => {
    expect(positionUpdates(['a', 'b', 'c'], (id) => ['a', 'b', 'c'].indexOf(id))).toEqual([])
  })
})

describe('dropPreview', () => {
  const columns = { queue: ['a', 'b', 'c'], wanted: ['x'] }

  it('puts the book at the place of the one under it', () => {
    expect(dropPreview(columns, 'a', 'c').queue).toEqual(['b', 'c', 'a'])
    expect(dropPreview(columns, 'c', 'a').queue).toEqual(['c', 'a', 'b'])
  })

  it('puts the book at the end when the list itself is under it', () => {
    expect(dropPreview(columns, 'a', 'queue').queue).toEqual(['b', 'c', 'a'])
  })

  it('changes nothing over itself, another list, the timeline or nothing', () => {
    for (const over of ['a', 'x', 'wanted', 'band', undefined]) {
      expect(dropPreview(columns, 'a', over)).toEqual(columns)
    }
    expect(dropPreview(columns, 'unknown', 'a')).toEqual(columns)
  })
})
