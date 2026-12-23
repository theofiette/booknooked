// Reading sheets as they were before every paper held blocks of text:
// an opinion, a list of quotes and sections with a single text. Only used
// to read older databases and older backups.

import { FIRST_BLOCK, QUOTES_PAPER, REVIEW_PAPER, startingPapers } from './readingSheet'
import type { ReadingSheet, SheetPaper } from './types'

/** A reading sheet of the version 1 of the data model. */
export interface OldReadingSheet extends Omit<ReadingSheet, 'papers'> {
  review: string
  quotes: { id: string; text: string }[]
  customSections: { id: string; title: string; content: string }[]
  sectionOrder?: string[] // 'review', 'quotes' and section ids; may be incomplete
  removedSections?: string[] // 'review' or 'quotes', deleted by the user
}

/**
 * Turns an old sheet into papers and blocks.
 * In: the old sheet. Out: the new one, in the order the papers had: the
 * opinion and each section become one block, each quote its own block.
 * Papers keep their id, so their places and looks still match. Effects:
 * none.
 */
export function convertOldSheet(old: OldReadingSheet): ReadingSheet {
  const { review, quotes, customSections, sectionOrder = [], removedSections = [], ...kept } = old
  const papers: SheetPaper[] = [
    ...startingPapers()
      .filter((paper) => !removedSections.includes(paper.id))
      .map((paper) => {
        if (paper.id === REVIEW_PAPER) {
          return { ...paper, blocks: [{ id: FIRST_BLOCK, text: review }] }
        }
        return paper.id === QUOTES_PAPER && quotes.length > 0
          ? { ...paper, blocks: quotes.map(({ id, text }) => ({ id, text })) }
          : paper
      }),
    ...customSections.map(({ id, title, content }) => ({ id, title, blocks: [{ id: FIRST_BLOCK, text: content }] })),
  ]
  // Papers missing from the saved order come last, in their usual order
  // (the sort keeps equal ones as they are).
  const rank = (paper: SheetPaper) => {
    const index = sectionOrder.indexOf(paper.id)
    return index === -1 ? sectionOrder.length : index
  }
  return { ...kept, papers: papers.sort((a, b) => rank(a) - rank(b)) }
}
