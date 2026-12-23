// Reading sheet of a book: overall opinion, quotes, custom sections and pictures. Where they are on the page is in
// domain/sheetLayout.ts. Pure functions: every change returns a new sheet.

import { forgetPiece } from './sheetLayout'
import { BUILT_IN_SECTIONS, type BuiltInSection, type CustomSection, type Quote, type ReadingSheet } from './types'

/** French title of each built-in section. */
export const BUILT_IN_SECTION_TITLES: Readonly<Record<BuiltInSection, string>> = {
  review: 'Avis',
  quotes: 'Citations',
}

/** A section as displayed: a built-in one, or a custom one. */
export type SheetSection =
  | { kind: 'builtIn'; key: BuiltInSection }
  | { kind: 'custom'; section: CustomSection }

/**
 * Tells whether a key names a built-in section.
 * In: any key of sectionOrder. Out: true for 'review' or 'quotes'.
 * Effects: none.
 */
export function isBuiltInSection(key: string): key is BuiltInSection {
  return (BUILT_IN_SECTIONS as readonly string[]).includes(key)
}

/**
 * Gives the complete, clean order of a sheet's sections.
 * In: a sheet; its sectionOrder may be missing (books saved before step 5)
 * or out of date. Out: every section key exactly once: the saved order
 * first (unknown keys, deleted sections and repeats dropped), then the
 * missing built-in sections in their default order, then the missing
 * custom sections in creation order. Effects: none.
 */
export function sectionOrder(sheet: ReadingSheet): string[] {
  const builtIn = BUILT_IN_SECTIONS.filter((key) => !sheet.removedSections?.includes(key))
  const valid = new Set<string>([...builtIn, ...sheet.customSections.map((s) => s.id)])
  const order: string[] = []
  for (const key of [
    ...(sheet.sectionOrder ?? []),
    ...builtIn,
    ...sheet.customSections.map((s) => s.id),
  ]) {
    if (valid.has(key) && !order.includes(key)) {
      order.push(key)
    }
  }
  return order
}

/**
 * Tells whether nothing was put in a sheet yet.
 * In: a sheet. Out: true without any written text, quote or picture; empty
 * papers and tags do not count. Effects: none.
 */
export function isSheetEmpty(sheet: ReadingSheet): boolean {
  return (
    sheet.review.trim() === '' &&
    sheet.quotes.length === 0 &&
    sheet.customSections.every((s) => s.content.trim() === '') &&
    (sheet.images ?? []).length === 0
  )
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
 * Removes a built-in section and what it holds (the confirmation is asked
 * by the interface).
 * In: a sheet and the section. Out: a new sheet without it, its texts, its
 * place nor its look. Effects: none.
 */
export function removeBuiltInSection(sheet: ReadingSheet, key: BuiltInSection): ReadingSheet {
  return {
    ...forgetPiece(sheet, key),
    ...(key === 'review' ? { review: '' } : { quotes: [] }),
    sectionOrder: sectionOrder(sheet).filter((k) => k !== key),
    removedSections: [...(sheet.removedSections ?? []).filter((k) => k !== key), key],
  }
}

/**
 * Puts back a built-in section deleted earlier, empty and last in the order.
 * In: a sheet and the section. Out: a new sheet. Effects: none.
 */
export function restoreBuiltInSection(sheet: ReadingSheet, key: BuiltInSection): ReadingSheet {
  return {
    ...sheet,
    sectionOrder: [...sectionOrder(sheet).filter((k) => k !== key), key],
    removedSections: (sheet.removedSections ?? []).filter((k) => k !== key),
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
