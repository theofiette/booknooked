import { setBlockText, setImageCaption } from '../domain/readingSheet'
import { dropDraft, loadDrafts, type Draft, type DraftStorage } from '../services/drafts'
import { editReadingSheet, getBook, updateBook } from './books'

/**
 * Puts the drafts left by the last visit back in their books, before the
 * first page shows.
 * In: the storage of the drafts (the browser's by default). Out: a promise
 * resolved when done. A draft whose book, paper, picture or text no longer exists is
 * erased; one that could not be saved is kept for the next launch.
 * Effects: database (books); localStorage.
 */
export async function restoreDrafts(storage?: DraftStorage): Promise<void> {
  for (const draft of loadDrafts(storage)) {
    try {
      if (await getBook(draft.bookId)) {
        await saveDraft(draft)
      }
      dropDraft(draft, storage)
    } catch (error) {
      console.error('Could not put a draft back', error)
    }
  }
}

/** Saves a draft where it belongs. In: the draft, of a book that exists. Out: a
 * promise resolved when done. Effects: database. */
async function saveDraft(draft: Draft): Promise<void> {
  if ('paperId' in draft) {
    await editReadingSheet(draft.bookId, (sheet) => setBlockText(sheet, draft.paperId, draft.blockId, draft.text))
  } else if ('captionOf' in draft) {
    await editReadingSheet(draft.bookId, (sheet) => setImageCaption(sheet, draft.captionOf, draft.text.trim()))
  } else {
    await updateBook(draft.bookId, { libraries: draft.text.trim() || undefined })
  }
}
