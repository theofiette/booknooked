// French texts of the « Sauvegarde » section. Pure functions, no React.

/**
 * Writes a number of books in French.
 * In: the count. Out: « 0 livre », « 1 livre », « 53 livres ». Effects: none.
 */
export function bookCount(count: number): string {
  return `${count} livre${count > 1 ? 's' : ''}`
}

/**
 * Writes the question asked before an import, with what will be lost.
 * In: the date of the backup (ISO 8601), its number of books, and the
 * number of books in the library now (undefined while not known).
 * Out: the question. Effects: none.
 */
export function importQuestion(exportedAt: string, newCount: number, currentCount: number | undefined): string {
  const date = new Date(exportedAt).toLocaleDateString('fr-FR')
  return `Remplacer toute la bibliothèque par cette sauvegarde du ${date} (${bookCount(newCount)}) ? ${lossWarning(currentCount)}`
}

/**
 * Says what an import erases.
 * In: the number of books in the library now, undefined while not known.
 * Out: the sentence; without books, it speaks of the data (the tags are
 * replaced too). Effects: none.
 */
function lossWarning(currentCount: number | undefined): string {
  if (currentCount === undefined || currentCount === 0) {
    return 'Les données actuelles seront effacées.'
  }
  return currentCount === 1
    ? 'Le livre actuel sera effacé.'
    : `Les ${currentCount} livres actuels seront effacés.`
}

/**
 * Writes the line about the last export.
 * In: its date, or null when there was none. Out: e.g. « Dernier export :
 * 22 décembre 2026 ». Effects: none.
 */
export function lastExportText(date: Date | null): string {
  if (date === null) {
    return 'Aucun export pour l’instant.'
  }
  const day = date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
  return `Dernier export : ${day}`
}

/** Days without an export after which the app reminds of it. */
const REMINDER_DAYS = 30

/**
 * Tells if it is time to remind of the export.
 * In: the date of the last export, or null; when each book was added (ISO
 * 8601); now. Out: true once 30 days have passed since the last export, or,
 * without any, since the first book. Never without books. Effects: none.
 */
export function isExportDue(lastExport: Date | null, addedAt: readonly string[], now: Date): boolean {
  if (addedAt.length === 0) {
    return false
  }
  const since = lastExport?.getTime() ?? Math.min(...addedAt.map((at) => Date.parse(at)))
  return now.getTime() - since >= REMINDER_DAYS * 86_400_000
}

/**
 * Writes the line about the copy made before the v2.
 * In: its date. Out: the sentence. Effects: none.
 */
export function safetyCopyText(date: Date): string {
  const day = date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
  return `Une copie faite juste avant la mise à jour du ${day} est gardée dans ce navigateur.`
}
