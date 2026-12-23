import { describe, expect, it } from 'vitest'
import { QUOTES_PAPER, REVIEW_PAPER } from './readingSheet'
import { pickQuote, savedQuotes } from './savedQuotes'
import type { Book } from './types'

/** Builds a book with these texts in its « Citations » paper. */
function bookWith(title: string, ...texts: string[]): Book {
  return {
    id: title,
    title,
    authors: [],
    status: 'lu',
    tagIds: [],
    sheet: {
      summary: '',
      papers: [
        { id: REVIEW_PAPER, title: 'Avis', blocks: [{ id: 'first', text: 'Un avis' }] },
        { id: QUOTES_PAPER, title: 'Citations', blocks: texts.map((text, i) => ({ id: String(i), text })) },
      ],
    },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  }
}

describe('savedQuotes', () => {
  it('reads the texts of the quotes papers only, with the title of the book', () => {
    expect(savedQuotes([bookWith('Emma', 'Une', 'Deux'), bookWith('Dracula', 'Trois')])).toEqual([
      { bookTitle: 'Emma', text: 'Une' },
      { bookTitle: 'Emma', text: 'Deux' },
      { bookTitle: 'Dracula', text: 'Trois' },
    ])
  })

  it('separates quotes at blank lines, and keeps single line breaks', () => {
    expect(savedQuotes([bookWith('Emma', 'Un vers\nun autre\n \nUne suite')]).map((q) => q.text)).toEqual([
      'Un vers\nun autre',
      'Une suite',
    ])
  })

  it('ignores empty texts', () => {
    expect(savedQuotes([bookWith('Emma', '', ' \n\n ')])).toEqual([])
  })
})

describe('pickQuote', () => {
  const quotes = savedQuotes([bookWith('Emma', 'a', 'b')])

  it('covers every quote', () => {
    expect(pickQuote(quotes, 0)?.text).toBe('a')
    expect(pickQuote(quotes, 0.999)?.text).toBe('b')
  })

  it('gives nothing without quotes', () => {
    expect(pickQuote([], 0.5)).toBeUndefined()
  })
})
