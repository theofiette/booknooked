// Quotes saved in the reading sheets, to show one of them at random.
// Pure, no React, no database.

import { QUOTES_PAPER } from './readingSheet'
import type { Book } from './types'

/** A quote and the book it comes from. */
export interface SavedQuote {
  bookTitle: string
  text: string
}

/**
 * Lists every quote of the library: the texts of the « Citations » papers.
 * A blank line in a text separates two quotes.
 * In: the books. Out: the quotes, without the empty ones. Effects: none.
 */
export function savedQuotes(books: readonly Book[]): SavedQuote[] {
  return books.flatMap((book) =>
    book.sheet.papers
      .filter((paper) => paper.id === QUOTES_PAPER)
      .flatMap((paper) => paper.blocks)
      .flatMap((block) => block.text.split(/\n\s*\n/))
      .map((text) => text.trim())
      .filter((text) => text !== '')
      .map((text) => ({ bookTitle: book.title, text })),
  )
}

/**
 * Picks one quote.
 * In: the quotes and a number from 0 (included) to 1 (excluded), drawn at
 * random. Out: a quote, or undefined when there is none. Effects: none.
 */
export function pickQuote(quotes: readonly SavedQuote[], draw: number): SavedQuote | undefined {
  return quotes[Math.floor(draw * quotes.length)]
}
