import { DEFAULT_STATUS, type NewBookInput } from './book'
import type { BookStatus } from './types'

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
 * In: the form values. Out: French error messages by field; an empty
 * object means the form can be saved. Effects: none.
 */
export function validateBookForm(values: BookFormValues): BookFormErrors {
  const errors: BookFormErrors = {}
  if (values.title.trim() === '') {
    errors.title = 'Le titre est obligatoire.'
  }
  if (parsePageCount(values.pageCount) === null) {
    errors.pageCount = 'Le nombre de pages doit être un nombre entier positif.'
  }
  return errors
}

/**
 * Converts valid form values into the input of addBook.
 * In: form values (call validateBookForm first). Out: trimmed fields;
 * empty texts become absent fields. Effects: none.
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
 * In: the source (e.g. a search result). Out: the same input the form
 * would give unchanged: trimmed fields, lowercase language, status
 * « voulu ». Effects: none.
 */
export function bookInputFromSource(source: BookFormSource): NewBookInput {
  return bookFormToInput(bookFormFromSource(source))
}
