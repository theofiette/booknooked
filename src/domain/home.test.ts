import { describe, expect, it } from 'vitest'
import { createBook } from './book'
import { homeSections } from './home'
import type { Book, BookStatus } from './types'

function book(id: string, status: BookStatus, createdAt: string, favorite = false): Book {
  return createBook({ title: id, authors: [], status, favorite }, id, createdAt)
}

const ids = (books: readonly Book[]) => books.map((b) => b.id)

describe('homeSections', () => {
  it('gives two empty sections for an empty library', () => {
    expect(homeSections([])).toEqual({ reading: [], favorites: [] })
  })

  it('puts only the books being read in « reading », most recently added first', () => {
    const books = [
      book('old', 'en_cours', '2026-01-01'),
      book('wanted', 'voulu', '2026-01-02'),
      book('queued', 'a_lire', '2026-01-03'),
      book('new', 'en_cours', '2026-01-04'),
      book('read', 'lu', '2026-01-05'),
      book('dropped', 'dnf', '2026-01-06'),
    ]
    expect(ids(homeSections(books).reading)).toEqual(['new', 'old'])
  })

  it('puts only the read books with a heart in « favorites », most recently added first', () => {
    const books = [
      book('old', 'lu', '2026-01-01', true),
      book('no-heart', 'lu', '2026-01-02'),
      book('new', 'lu', '2026-01-03', true),
    ]
    expect(ids(homeSections(books).favorites)).toEqual(['new', 'old'])
  })

  it('ignores the saved heart of a book that is no longer « lu »', () => {
    const { reading, favorites } = homeSections([book('again', 'en_cours', '2026-01-01', true)])
    expect(ids(reading)).toEqual(['again'])
    expect(favorites).toEqual([])
  })

  it('does not change the given array', () => {
    const books = [book('a', 'lu', '2026-01-01', true), book('b', 'lu', '2026-01-02', true)]
    homeSections(books)
    expect(ids(books)).toEqual(['a', 'b'])
  })
})
