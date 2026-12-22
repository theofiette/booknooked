// The Google Books key typed in the settings. It stays in this browser
// (localStorage), outside the database, so that a backup never holds it.

/** Name of the localStorage entry. */
export const API_KEY_ENTRY = 'booknooked.googleBooksApiKey'

/** The part of the browser's storage used here (replaced in tests). */
export type KeyStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/**
 * Reads the saved key.
 * In: the storage (the browser's by default). Out: the key, or '' when
 * there is none or when the browser blocks its storage.
 * Effects: none (reads localStorage).
 */
export function loadApiKey(storage?: KeyStorage): string {
  try {
    return (storage ?? localStorage).getItem(API_KEY_ENTRY) ?? ''
  } catch {
    return ''
  }
}

/**
 * Saves the key, without the spaces around it.
 * In: the typed key and the storage (the browser's by default); a blank
 * key removes the saved one. Out: the key as saved, '' if removed.
 * Effects: writes localStorage. Throws if the browser refuses.
 */
export function saveApiKey(key: string, storage: KeyStorage = localStorage): string {
  const trimmed = key.trim()
  if (trimmed === '') {
    storage.removeItem(API_KEY_ENTRY)
  } else {
    storage.setItem(API_KEY_ENTRY, trimmed)
  }
  return trimmed
}
