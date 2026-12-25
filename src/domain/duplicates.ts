/** What is needed to tell whether a book is already in the library. */
export interface BookIdentity {
  googleBooksId?: string
  title: string
  authors: readonly string[]
}

/**
 * Normalizes a text for searches and duplicate detection: ignores case,
 * accents and every whitespace (project file, screen 5), and the way the same
 * sign is typed: ’ or ', œ or oe, æ or ae.
 * In: any text. Out: the normalized text. Effects: none.
 */
export function normalizeForComparison(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[’‘ʼ´`]/gu, "'")
    .replace(/œ/gu, 'oe')
    .replace(/æ/gu, 'ae')
    .replace(/\s+/gu, '')
}

/** Normalized title and first author of the books already compared. A
 * WeakMap forgets a book by itself once nothing else uses it. Books are
 * never changed in place (a change makes a new object), so a kept text is
 * always right. */
const comparedTexts = new WeakMap<BookIdentity, { title: string; firstAuthor: string }>()

/**
 * Gives the texts of a book used to compare it.
 * In: a book. Out: its normalized title and first author.
 * Effects: keeps them for the next call, since normalizing is slow and the
 * search page compares every result with every book.
 */
function textsOf(book: BookIdentity): { title: string; firstAuthor: string } {
  let texts = comparedTexts.get(book)
  if (!texts) {
    texts = {
      title: normalizeForComparison(book.title),
      firstAuthor: normalizeForComparison(book.authors[0] ?? ''),
    }
    comparedTexts.set(book, texts)
  }
  return texts
}

/**
 * Finds the book of the library that a candidate would duplicate.
 * A duplicate has the same Google Books id, or the same normalized title
 * and the same normalized first author.
 * In: the candidate and the books to compare it with (the library, or the
 * books chosen for a new saga).
 * Out: the first matching book, or undefined. Effects: none.
 */
export function findDuplicate<T extends BookIdentity>(candidate: BookIdentity, books: readonly T[]): T | undefined {
  const title = normalizeForComparison(candidate.title)
  const firstAuthor = normalizeForComparison(candidate.authors[0] ?? '')
  return books.find((book) => {
    if (candidate.googleBooksId !== undefined && book.googleBooksId === candidate.googleBooksId) {
      return true
    }
    const texts = textsOf(book)
    return texts.title === title && texts.firstAuthor === firstAuthor
  })
}
