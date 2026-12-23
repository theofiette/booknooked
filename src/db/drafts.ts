import { setBlockText } from '../domain/readingSheet'
import { dropDraft, loadDrafts, type DraftStorage } from '../services/drafts'
import { editReadingSheet, getBook } from './books'

/**
 * Puts the drafts left by the last visit back in their books, before the
 * first page shows.
 * In: the storage of the drafts (the browser's by default). Out: a promise
 * resolved when done. A draft whose book, paper or text no longer exists is
 * erased; one that could not be saved is kept for the next launch.
 * Effects: database (reading sheets); localStorage.
 */
export async function restoreDrafts(storage?: DraftStorage): Promise<void> {
  for (const draft of loadDrafts(storage)) {
    try {
      if (await getBook(draft.bookId)) {
        await editReadingSheet(draft.bookId, (sheet) => setBlockText(sheet, draft.paperId, draft.blockId, draft.text))
      }
      dropDraft(draft, storage)
    } catch (error) {
      console.error('Could not put a draft back', error)
    }
  }
}
