// Reading sheet of a book: papers made of blocks of text, and pictures.
// Every paper works the same way; « Avis » and « Citations » are only the
// two papers a new sheet starts with. Where the papers are on the page is
// in domain/sheetLayout.ts. Pure functions: every change returns a new sheet.

import { forgetPiece } from './sheetLayout'
import type { PaperKind, PiecePlace, ReadingSheet, SheetPaper, TextBlock } from './types'

/** Id of the paper « Avis ». */
export const REVIEW_PAPER = 'review'
/** Id of the paper « Citations ». */
export const QUOTES_PAPER = 'quotes'

/** Usual kind of the two starting papers; the user's own ones are plain. */
export const SECTION_PAPERS: Readonly<Partial<Record<string, PaperKind>>> = {
  [REVIEW_PAPER]: 'ruled',
  [QUOTES_PAPER]: 'kraft',
}

/** Papers of a new sheet, in order. */
const STARTING_PAPERS: readonly Pick<SheetPaper, 'id' | 'title'>[] = [
  { id: REVIEW_PAPER, title: 'Avis' },
  { id: QUOTES_PAPER, title: 'Citations' },
]

/** Id of the block every paper starts with (ids are unique in a paper). */
export const FIRST_BLOCK = 'first'

/**
 * Builds a paper with one empty block.
 * In: its id and title. Out: the paper. Effects: none.
 */
function newPaper(id: string, title: string): SheetPaper {
  return { id, title, blocks: [{ id: FIRST_BLOCK, text: '' }] }
}

/**
 * Gives the papers of a new sheet.
 * In: nothing. Out: « Avis » and « Citations », empty. Effects: none.
 */
export function startingPapers(): SheetPaper[] {
  return STARTING_PAPERS.map(({ id, title }) => newPaper(id, title))
}

/**
 * Lists the starting papers the user deleted.
 * In: a sheet. Out: those it no longer has, empty, ready to be put back.
 * Effects: none.
 */
export function missingPapers(sheet: ReadingSheet): SheetPaper[] {
  return startingPapers().filter(({ id }) => !sheet.papers.some((p) => p.id === id))
}

/**
 * Tells whether nothing was put in a sheet yet.
 * In: a sheet. Out: true without any written text or picture; empty papers
 * and tags do not count. Effects: none.
 */
export function isSheetEmpty(sheet: ReadingSheet): boolean {
  return (
    sheet.papers.every((p) => p.blocks.every((b) => b.text.trim() === '')) && (sheet.images ?? []).length === 0
  )
}

/**
 * Adds a paper with one empty block, after the others.
 * In: a sheet, the title and the paper's id. Out: a new sheet; unchanged
 * if the trimmed title is empty or the id already there. Effects: none.
 */
export function addPaper(sheet: ReadingSheet, title: string, id: string): ReadingSheet {
  const trimmed = title.trim()
  if (trimmed === '' || sheet.papers.some((p) => p.id === id)) {
    return sheet
  }
  return { ...sheet, papers: [...sheet.papers, newPaper(id, trimmed)] }
}

/**
 * Renames a paper.
 * In: a sheet, the paper's id and the title. Out: a new sheet; unchanged
 * if the trimmed title is empty (a paper always keeps a title). Effects:
 * none.
 */
export function renamePaper(sheet: ReadingSheet, id: string, title: string): ReadingSheet {
  const trimmed = title.trim()
  return trimmed === '' ? sheet : changePaper(sheet, id, (paper) => ({ ...paper, title: trimmed }))
}

/**
 * Removes a paper and its texts (the confirmation is asked by the
 * interface).
 * In: a sheet and the paper's id. Out: a new sheet without it, its place
 * nor its look. Effects: none.
 */
export function removePaper(sheet: ReadingSheet, id: string): ReadingSheet {
  return { ...forgetPiece(sheet, id), papers: sheet.papers.filter((p) => p.id !== id) }
}

/**
 * Adds an empty block at the end of a paper.
 * In: a sheet, the paper's id and the new block's id. Out: a new sheet.
 * Effects: none.
 */
export function addBlock(sheet: ReadingSheet, paperId: string, blockId: string): ReadingSheet {
  return changePaper(sheet, paperId, (paper) => ({ ...paper, blocks: [...paper.blocks, { id: blockId, text: '' }] }))
}

/**
 * Changes the text of a block.
 * In: a sheet, the ids of the paper and of the block, and the text. Out: a
 * new sheet; a block deleted meanwhile does not come back. Effects: none.
 */
export function setBlockText(sheet: ReadingSheet, paperId: string, blockId: string, text: string): ReadingSheet {
  return changePaper(sheet, paperId, (paper) => ({
    ...paper,
    blocks: paper.blocks.map((b) => (b.id === blockId ? { ...b, text } : b)),
  }))
}

/**
 * Removes a block (the confirmation is asked by the interface).
 * In: a sheet, the ids of the paper and of the block. Out: a new sheet; the
 * paper stays, even without any block. Effects: none.
 */
export function removeBlock(sheet: ReadingSheet, paperId: string, blockId: string): ReadingSheet {
  return changePaper(sheet, paperId, (paper) => ({ ...paper, blocks: paper.blocks.filter((b) => b.id !== blockId) }))
}

/**
 * Moves or resizes blocks in their paper.
 * In: a sheet, the paper's id and the places that change, by block id. Out:
 * a new sheet; the other blocks keep theirs. Effects: none.
 */
export function placeBlocks(
  sheet: ReadingSheet,
  paperId: string,
  places: Readonly<Record<string, PiecePlace>>,
): ReadingSheet {
  return changePaper(sheet, paperId, (paper) => ({
    ...paper,
    blocks: paper.blocks.map((block) => {
      const place = places[block.id]
      return place ? { ...block, place } : block
    }),
  }))
}

/**
 * Gives the places of a paper's blocks.
 * In: the blocks. Out: the place of each one that has been moved, by block
 * id. Effects: none.
 */
export function blockPlaces(blocks: readonly TextBlock[]): Record<string, PiecePlace> {
  return Object.fromEntries(blocks.flatMap((b) => (b.place ? [[b.id, b.place]] : [])))
}

/**
 * Changes one paper of a sheet.
 * In: a sheet, the paper's id and a function that builds the new paper.
 * Out: a new sheet, with the same papers if the id is unknown. Effects:
 * none.
 */
function changePaper(sheet: ReadingSheet, id: string, change: (paper: SheetPaper) => SheetPaper): ReadingSheet {
  return { ...sheet, papers: sheet.papers.map((p) => (p.id === id ? change(p) : p)) }
}

/**
 * Adds a picture, without a caption.
 * In: a sheet and the picture's id. Out: a new sheet. Effects: none.
 */
export function addSheetImage(sheet: ReadingSheet, id: string): ReadingSheet {
  return { ...sheet, images: [...(sheet.images ?? []), { id, caption: '' }] }
}

/**
 * Changes the caption of a picture.
 * In: a sheet, the picture's id and the text. Out: a new sheet.
 * Effects: none.
 */
export function setImageCaption(sheet: ReadingSheet, id: string, caption: string): ReadingSheet {
  return { ...sheet, images: sheet.images?.map((i) => (i.id === id ? { ...i, caption } : i)) }
}

/**
 * Removes a picture.
 * In: a sheet and the picture's id. Out: a new sheet without it, its place
 * nor its look. Effects: none.
 */
export function removeSheetImage(sheet: ReadingSheet, id: string): ReadingSheet {
  return { ...forgetPiece(sheet, id), images: sheet.images?.filter((i) => i.id !== id) }
}
