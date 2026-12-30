// Languages of the books: saved as typed or as Google Books gives them
// ('fr', 'en-US'…), compared and shown by their main code.
// Pure functions: no dependency on React or on the database.

import type { Book } from './types'

/**
 * Gives the code that identifies a language, without its country.
 * In: the language of a book, such as 'en-US' (may be missing). Out: 'en', or
 * undefined when there is none. Effects: none.
 */
export function languageKey(language: string | undefined): string | undefined {
  return language?.trim().toLowerCase().split(/[-_]/)[0] || undefined
}

/**
 * Names a language in French.
 * In: its code. Out: « anglais » for 'en'; the code itself when it is not a
 * known one. Effects: none.
 */
export function languageName(key: string): string {
  try {
    return new Intl.DisplayNames(['fr'], { type: 'language' }).of(key) ?? key
  } catch {
    return key // not written like a code
  }
}

/** Names a language at the start of a line. In: its code. Out: « Anglais »
 * for 'en'. Effects: none. */
export function capitalizedLanguage(key: string): string {
  const name = languageName(key)
  return name.charAt(0).toUpperCase() + name.slice(1)
}

/**
 * Lists the languages offered for a goal.
 * In: every book. Out: French, English and the languages of the library, by
 * French name. Effects: none.
 */
export function languageChoices(books: readonly Book[]): { key: string; name: string }[] {
  const keys = new Set(['fr', 'en'])
  for (const book of books) {
    const key = languageKey(book.language)
    if (key !== undefined) {
      keys.add(key)
    }
  }
  return [...keys]
    .map((key) => ({ key, name: languageName(key) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'))
}
