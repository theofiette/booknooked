import { DEFAULT_STATUS, type BookChanges, type NewBookInput } from './book'
import { isDay, isEndPossible, LATE_END } from './readingDates'
import type { Book, BookStatus } from './types'

/**
 * Values of the add-a-book form, as typed by the user (texts), plus the
 * Google Books id when the form was prefilled from a search result.
 */
export interface BookFormValues {
  googleBooksId?: string
  title: string
  authors: string // comma-separated names
  coverUrl: string
  pageCount: string
  language: string
  publishedDate: string
  description: string
  status: BookStatus
  endDate?: string // last day of a book added as « lu », as typed
}

/** Book data that can prefill the form (e.g. a Google Books result). */
export interface BookFormSource {
  googleBooksId?: string
  title: string
  authors: readonly string[]
  coverUrl?: string
  pageCount?: number
  language?: string
  publishedDate?: string
  description?: string
}

/** Error messages of the form, by field; an absent key means no error. */
export interface BookFormErrors {
  title?: string
  pageCount?: string
  endDate?: string
}

/**
 * Builds the values of an empty form (manual entry).
 * In: nothing. Out: empty texts and the default status. Effects: none.
 */
export function emptyBookForm(): BookFormValues {
  return {
    title: '',
    authors: '',
    coverUrl: '',
    pageCount: '',
    language: '',
    publishedDate: '',
    description: '',
    status: DEFAULT_STATUS,
  }
}

/**
 * Builds form values prefilled from existing book data.
 * In: the source (e.g. a search result). Out: form values with the default
 * status. Effects: none.
 */
export function bookFormFromSource(source: BookFormSource): BookFormValues {
  return {
    googleBooksId: source.googleBooksId,
    title: source.title,
    authors: source.authors.join(', '),
    coverUrl: source.coverUrl ?? '',
    pageCount: source.pageCount === undefined ? '' : String(source.pageCount),
    language: source.language ?? '',
    publishedDate: source.publishedDate ?? '',
    description: source.description ?? '',
    status: DEFAULT_STATUS,
  }
}

/**
 * Splits the authors field into names.
 * In: comma-separated names. Out: trimmed, non-empty names, in order.
 * Effects: none.
 */
export function parseAuthors(text: string): string[] {
  return text
    .split(',')
    .map((name) => name.trim())
    .filter((name) => name !== '')
}

/**
 * Reads the page count field.
 * In: the typed text. Out: a positive whole number, undefined when the
 * field is empty, or null when the text is not a valid page count.
 * Effects: none.
 */
export function parsePageCount(text: string): number | undefined | null {
  const trimmed = text.trim()
  if (trimmed === '') {
    return undefined
  }
  if (!/^\d+$/.test(trimmed)) {
    return null
  }
  const value = Number(trimmed)
  return value > 0 ? value : null
}

/**
 * Checks the form.
 * In: the form values and the current day. Out: French error messages by field; an empty
 * object means the form can be saved. Effects: none.
 */
export function validateBookForm(values: BookFormValues, today: string): BookFormErrors {
  const errors: BookFormErrors = {}
  if (values.title.trim() === '') {
    errors.title = 'Le titre est obligatoire.'
  }
  if (parsePageCount(values.pageCount) === null) {
    errors.pageCount = 'Le nombre de pages doit être un nombre entier positif.'
  }
  if (isDay(values.endDate) && !isEndPossible(values.status, values.endDate, today)) {
    errors.endDate = LATE_END
  }
  return errors
}

/**
 * Converts valid form values into the input of addBook.
 * In: form values (call validateBookForm first). Out: trimmed fields;
 * empty texts become absent fields, as does a day not fully typed. Effects:
 * none.
 */
export function bookFormToInput(values: BookFormValues): NewBookInput {
  return {
    googleBooksId: values.googleBooksId,
    title: values.title.trim(),
    authors: parseAuthors(values.authors),
    coverUrl: optionalText(values.coverUrl),
    pageCount: parsePageCount(values.pageCount) ?? undefined,
    language: optionalText(values.language)?.toLowerCase(),
    publishedDate: optionalText(values.publishedDate),
    description: optionalText(values.description),
    status: values.status,
    endDate: values.status === 'lu' && isDay(values.endDate) ? values.endDate : undefined,
  }
}

/**
 * Trims a text and drops it when empty.
 * In: a text. Out: the trimmed text, or undefined. Effects: none.
 */
function optionalText(text: string): string | undefined {
  const trimmed = text.trim()
  return trimmed === '' ? undefined : trimmed
}

/**
 * Builds the input of addBook straight from book data, without the form:
 * a click on a search result saves the book as is.
 * In: the source (e.g. a search result) and the status of the new book
 * (« a_lire » by default). Out: the same input the form would give
 * unchanged: trimmed fields, lowercase language. Effects: none.
 */
export function bookInputFromSource(
  source: BookFormSource,
  status: BookStatus = DEFAULT_STATUS,
  endDate?: string,
): NewBookInput {
  return bookFormToInput({ ...bookFormFromSource(source), status, endDate })
}

/**
 * Builds the values of the edit form from a saved book.
 * In: the book. Out: its fields as texts (missing fields become empty
 * texts), with its Google Books id and status. Effects: none.
 */
export function bookFormFromBook(book: Book): BookFormValues {
  return { ...bookFormFromSource(book), status: book.status }
}

/**
 * Converts valid edit form values into changes for updateBook.
 * In: form values (call validateBookForm first). Out: the book's
 * information fields; a field emptied by the user is set to undefined, so
 * that updateBook removes it. Status, Google Books id and reading sheet
 * are not part of the changes. Effects: none.
 */
export function bookFormToChanges(values: BookFormValues): BookChanges {
  const input = bookFormToInput(values)
  return {
    title: input.title,
    authors: input.authors,
    coverUrl: input.coverUrl,
    pageCount: input.pageCount,
    language: input.language,
    publishedDate: input.publishedDate,
    description: input.description,
  }
}
