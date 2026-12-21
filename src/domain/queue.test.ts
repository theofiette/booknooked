import { describe, expect, it } from 'vitest'
import { createBook } from './book'
import { renumberQueue } from './queue'
import type { Book, BookStatus } from './types'

function book(id: string, status: BookStatus, queuePosition?: number, createdAt = '2026-01-01'): Book {
  const b = createBook({ title: id, authors: [], status }, id, createdAt)
  return queuePosition === undefined ? b : { ...b, queuePosition }
}

describe('renumberQueue', () => {
  it('changes nothing when positions are already 0, 1, 2', () => {
    expect(renumberQueue([book('a', 'a_lire', 0), book('b', 'a_lire', 1), book('c', 'a_lire', 2)])).toEqual([])
  })

  it('closes a gap left by a removed book', () => {
    expect(renumberQueue([book('a', 'a_lire', 0), book('c', 'a_lire', 2), book('d', 'a_lire', 3)])).toEqual([
      { id: 'c', queuePosition: 1 },
      { id: 'd', queuePosition: 2 },
    ])
  })

  it('ignores books that are not a_lire', () => {
    expect(renumberQueue([book('a', 'voulu'), book('b', 'a_lire', 5), book('c', 'lu')])).toEqual([
      { id: 'b', queuePosition: 0 },
    ])
  })

  it('puts books without a position last, oldest first', () => {
    expect(
      renumberQueue([
        book('late', 'a_lire', undefined, '2026-02-01'),
        book('early', 'a_lire', undefined, '2026-01-01'),
        book('placed', 'a_lire', 4),
      ]),
    ).toEqual([
      { id: 'placed', queuePosition: 0 },
      { id: 'early', queuePosition: 1 },
      { id: 'late', queuePosition: 2 },
    ])
  })
})
