// Reading sheet of a book: overall opinion, the reader's own summary,
// quotes, custom sections and pictures. Where they are on the page is in
// domain/sheetLayout.ts. Pure functions: every change returns a new sheet.

import { forgetPiece } from './sheetLayout'
import type { CustomSection, Quote, ReadingSheet } from './types'

/** The sections every sheet has; they cannot be deleted. */
export type BuiltInSection = 'review' | 'summary' | 'quotes'

/** Built-in sections in their default order. */
export const BUILT_IN_SECTIONS: readonly BuiltInSection[] = ['review', 'summary', 'quotes']

/** French title of each built-in section. */
export const BUILT_IN_SECTION_TITLES: Readonly<Record<BuiltInSection, string>> = {
  review: 'Avis',
  summary: 'Résumé',
  quotes: 'Citations',
}

/** A section as displayed: a built-in one, or a custom one. */
export type SheetSection =
  | { kind: 'builtIn'; key: BuiltInSection }
  | { kind: 'custom'; section: CustomSection }

/**
 * Tells whether a key names a built-in section.
 * In: any key of sectionOrder. Out: true for 'review', 'summary' or
 * 'quotes'. Effects: none.
 */
export function isBuiltInSection(key: string): key is BuiltInSection {
  return (BUILT_IN_SECTIONS as readonly string[]).includes(key)
}

/**
 * Gives the complete, clean order of a sheet's sections.
 * In: a sheet; its sectionOrder may be missing (books saved before step 5)
 * or out of date. Out: every section key exactly once: the saved order
 * first (unknown keys and repeats dropped), then the missing built-in
 * sections in their default order, then the missing custom sections in
 * creation order. Effects: none.
 */
export function sectionOrder(sheet: ReadingSheet): string[] {
  const valid = new Set<string>([...BUILT_IN_SECTIONS, ...sheet.customSections.map((s) => s.id)])
  const order: string[] = []
  for (const key of [
    ...(sheet.sectionOrder ?? []),
    ...BUILT_IN_SECTIONS,
    ...sheet.customSections.map((s) => s.id),
  ]) {
    if (valid.has(key) && !order.includes(key)) {
      order.push(key)
    }
  }
  return order
}

/**
 * Lists a sheet's sections in display order.
 * In: a sheet. Out: built-in and custom sections, in the order of
 * sectionOrder(). Effects: none.
 */
export function orderedSections(sheet: ReadingSheet): SheetSection[] {
  return sectionOrder(sheet).flatMap((key): SheetSection[] => {
    if (isBuiltInSection(key)) {
      return [{ kind: 'builtIn', key }]
    }
    const section = sheet.customSections.find((s) => s.id === key)
    return section ? [{ kind: 'custom', section }] : []
  })
}

/**
 * Adds a quote at the end of the list.
 * In: a sheet, the quote text and the new quote's id. Out: a new sheet;
 * unchanged if the trimmed text is empty. Effects: none.
 */
export function addQuote(sheet: ReadingSheet, text: string, id: string): ReadingSheet {
  const trimmed = text.trim()
  if (trimmed === '') {
    return sheet
  }
  const quote: Quote = { id, text: trimmed }
  return { ...sheet, quotes: [...sheet.quotes, quote] }
}

/**
 * Changes the text of a quote.
 * In: a sheet, the quote id and the new text. Out: a new sheet; unchanged
 * if the trimmed text is empty or the quote is unknown. Effects: none.
 */
export function updateQuote(sheet: ReadingSheet, id: string, text: string): ReadingSheet {
  const trimmed = text.trim()
  if (trimmed === '') {
    return sheet
  }
  return { ...sheet, quotes: sheet.quotes.map((q) => (q.id === id ? { ...q, text: trimmed } : q)) }
}

/**
 * Removes a quote (the confirmation is asked by the interface).
 * In: a sheet and the quote id. Out: a new sheet without it. Effects: none.
 */
export function removeQuote(sheet: ReadingSheet, id: string): ReadingSheet {
  return { ...sheet, quotes: sheet.quotes.filter((q) => q.id !== id) }
}

/**
 * Adds a custom section, placed last in the order.
 * In: a sheet, the section title and the new section's id. Out: a new
 * sheet with an empty section; unchanged if the trimmed title is empty.
 * Effects: none.
 */
export function addCustomSection(sheet: ReadingSheet, title: string, id: string): ReadingSheet {
  const trimmed = title.trim()
  if (trimmed === '') {
    return sheet
  }
  const order = sectionOrder(sheet)
  return {
    ...sheet,
    customSections: [...sheet.customSections, { id, title: trimmed, content: '' }],
    sectionOrder: [...order, id],
  }
}

/**
 * Renames a custom section or changes its text.
 * In: a sheet, the section id and the changes; a blank title is ignored
 * (a section always keeps a title). Out: a new sheet. Effects: none.
 */
export function updateCustomSection(
  sheet: ReadingSheet,
  id: string,
  changes: { title?: string; content?: string },
): ReadingSheet {
  const title = changes.title?.trim()
  return {
    ...sheet,
    customSections: sheet.customSections.map((s) =>
      s.id === id
        ? {
            ...s,
            title: title === undefined || title === '' ? s.title : title,
            content: changes.content ?? s.content,
          }
        : s,
    ),
  }
}

/**
 * Removes a custom section (the confirmation is asked by the interface).
 * In: a sheet and the section id. Out: a new sheet without it, also gone
 * from the order and from the page. Effects: none.
 */
export function removeCustomSection(sheet: ReadingSheet, id: string): ReadingSheet {
  return {
    ...forgetPiece(sheet, id),
    customSections: sheet.customSections.filter((s) => s.id !== id),
    sectionOrder: sectionOrder(sheet).filter((key) => key !== id),
  }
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
