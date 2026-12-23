// Date of the last export. It stays in this browser (localStorage),
// outside the database: an import must not change it.

/** Name of the localStorage entry. */
export const LAST_EXPORT_ENTRY = 'booknooked.lastExportAt'

/** The part of the browser's storage used here (replaced in tests). */
export type ExportDateStorage = Pick<Storage, 'getItem' | 'setItem'>

/**
 * Reads the date of the last export.
 * In: the storage (the browser's by default). Out: the date, or null when
 * there is none, when it is unreadable or when the browser blocks its
 * storage. Effects: none (reads localStorage).
 */
export function loadLastExport(storage?: ExportDateStorage): Date | null {
  try {
    const saved = (storage ?? localStorage).getItem(LAST_EXPORT_ENTRY)
    const date = saved === null ? null : new Date(saved)
    return date === null || Number.isNaN(date.getTime()) ? null : date
  } catch {
    return null
  }
}

/**
 * Saves the date of an export.
 * In: the date and the storage (the browser's by default). Out: nothing.
 * Effects: writes localStorage; does nothing if the browser refuses, since
 * the backup itself was downloaded.
 */
export function saveLastExport(date: Date, storage?: ExportDateStorage): void {
  try {
    ;(storage ?? localStorage).setItem(LAST_EXPORT_ENTRY, date.toISOString())
  } catch (error) {
    console.error('Could not save the date of the export', error)
  }
}
