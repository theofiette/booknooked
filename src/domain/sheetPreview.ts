// What a reading sheet shows first: the small preview that slides out of a
// book in the grid. Pure functions: no dependency on React or on the
// database.

import { orderedSections, SECTION_PAPERS, type SheetSection } from './readingSheet'
import type { PaperKind, ReadingSheet } from './types'

/** Longest text given to a preview: it only shows a few lines. */
export const PREVIEW_LENGTH = 200

/** The piece at the top of a sheet, with what is needed to draw it. */
export type SheetPreview =
  | {
      kind: 'text'
      text: string // starts with the first written character
      paper: PaperKind
      color?: string // key of theme.paper.colors, if the user chose one
      tint?: number // rank of the usual pastel of the user's own sections
    }
  | { kind: 'picture'; imageId: string }

/**
 * Gives the text of a section.
 * In: the sheet and the section. Out: its text, or its quotes one under
 * the other; '' when nothing is written. Effects: none.
 */
function sectionText(sheet: ReadingSheet, section: SheetSection): string {
  if (section.kind === 'custom') {
    return section.section.content.trim()
  }
  return (section.key === 'review' ? sheet.review : sheet.quotes.map((q) => q.text).join('\n')).trim()
}

/**
 * Finds what is at the top of a sheet.
 * In: the sheet. Out: its highest text or picture, or undefined if there
 * is none. Empty papers and tags do not count. As on the page, the pieces
 * without a place come after the others, papers first. Effects: none.
 */
export function sheetPreview(sheet: ReadingSheet): SheetPreview | undefined {
  const texts = orderedSections(sheet).flatMap((section): { key: string; preview: SheetPreview }[] => {
    const text = sectionText(sheet, section).slice(0, PREVIEW_LENGTH)
    if (text === '') {
      return []
    }
    const custom = section.kind === 'custom'
    const key = custom ? section.section.id : section.key
    const look = sheet.looks?.[key]
    return [
      {
        key,
        preview: {
          kind: 'text',
          text,
          paper: look?.paper ?? (custom ? 'tint' : SECTION_PAPERS[section.key]),
          color: look?.color,
          tint: custom ? sheet.customSections.indexOf(section.section) : undefined,
        },
      },
    ]
  })
  const pictures = (sheet.images ?? []).map(({ id }): { key: string; preview: SheetPreview } => ({
    key: id,
    preview: { kind: 'picture', imageId: id },
  }))
  const height = (key: string) => sheet.places?.[key]?.y ?? Number.MAX_VALUE
  // The sort keeps the order of the pieces at the same height.
  const [top] = [...texts, ...pictures].sort((a, b) => height(a.key) - height(b.key))
  return top?.preview
}
