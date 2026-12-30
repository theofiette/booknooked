// Drafts of a book's page: every text being typed that saves by itself (reading
// sheet, captions of its pictures, libraries), copied at once in
// this browser (localStorage). The database takes a moment to save, and a
// save under way is lost when the app is closed; localStorage is written
// before the next key. A draft is erased as soon as its text is in the
// database, so there is usually none left.

/** Start of the name of each localStorage entry; one entry per text. */
export const DRAFT_PREFIX = 'booknooked.draft:'

/** Where a text belongs: a block of a paper, the caption of a picture, or the
 * libraries that have the book. */
export type DraftPlace =
  | { bookId: string; paperId: string; blockId: string }
  | { bookId: string; captionOf: string }
  | { bookId: string; field: 'libraries' }

/** A text not saved in the database yet, and where it belongs. */
export type Draft = DraftPlace & { text: string }

/** The part of the browser's storage used here (replaced in tests). */
export type DraftStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>

/**
 * Names the localStorage entry of a draft.
 * In: where the text belongs. Out: the name. Effects: none.
 */
function entryOf(place: DraftPlace): string {
  const ids =
    'paperId' in place
      ? [place.bookId, place.paperId, place.blockId]
      : 'captionOf' in place
        ? [place.bookId, 'caption', place.captionOf]
        : [place.bookId, place.field]
  return `${DRAFT_PREFIX}${JSON.stringify(ids)}`
}

/**
 * Keeps a draft, in place of the last one of the same text.
 * In: the draft and the storage (the browser's by default). Out: nothing.
 * Effects: writes localStorage; does nothing if the browser refuses, since
 * the text is also saved in the database a moment later.
 */
export function keepDraft(draft: Draft, storage?: DraftStorage): void {
  try {
    ;(storage ?? localStorage).setItem(entryOf(draft), JSON.stringify(draft))
  } catch (error) {
    console.error('Could not keep the draft', error)
  }
}

/**
 * Erases a draft whose text is now in the database.
 * In: the draft as saved and the storage (the browser's by default). Out:
 * nothing. Effects: writes localStorage; a newer draft of the same text,
 * typed during the save, is kept.
 */
export function dropDraft(draft: Draft, storage?: DraftStorage): void {
  try {
    const store = storage ?? localStorage
    if (store.getItem(entryOf(draft)) === JSON.stringify(draft)) {
      store.removeItem(entryOf(draft))
    }
  } catch (error) {
    console.error('Could not erase the draft', error)
  }
}

/**
 * Reads every draft.
 * In: the storage (the browser's by default). Out: the drafts; none if the
 * browser blocks its storage. An unreadable entry is ignored. Effects: none
 * (reads localStorage).
 */
export function loadDrafts(storage?: DraftStorage): Draft[] {
  try {
    const store = storage ?? localStorage
    return entryNames(store)
      .map((name) => parseDraft(store.getItem(name)))
      .filter((draft) => draft !== undefined)
  } catch {
    return []
  }
}

/**
 * Erases every draft, when the whole library is replaced.
 * In: the storage (the browser's by default). Out: nothing. Effects: writes
 * localStorage.
 */
export function dropAllDrafts(storage?: DraftStorage): void {
  try {
    const store = storage ?? localStorage
    entryNames(store).forEach((name) => store.removeItem(name))
  } catch (error) {
    console.error('Could not erase the drafts', error)
  }
}

/** Lists the entries of the drafts. In: the storage. Out: their names. Effects: none. */
function entryNames(store: DraftStorage): string[] {
  return Array.from({ length: store.length }, (_, i) => store.key(i)).filter(
    (name): name is string => name !== null && name.startsWith(DRAFT_PREFIX),
  )
}

/** Reads one entry. In: its content. Out: the draft, or undefined if unreadable. Effects: none. */
function parseDraft(content: string | null): Draft | undefined {
  try {
    const value: unknown = JSON.parse(content ?? '')
    return isDraft(value) ? value : undefined
  } catch {
    return undefined
  }
}

/** Checks a draft. In: any value. Out: true if valid. Effects: none. */
function isDraft(value: unknown): value is Draft {
  if (typeof value !== 'object' || value === null) {
    return false
  }
  const hasTexts = (...names: string[]) => names.every((name) => typeof Reflect.get(value, name) === 'string')
  return (
    hasTexts('bookId', 'text') &&
    (hasTexts('paperId', 'blockId') || hasTexts('captionOf') || Reflect.get(value, 'field') === 'libraries')
  )
}
