import { describe, expect, it } from 'vitest'
import { PREVIEW_LENGTH, sheetPreview } from './sheetPreview'
import type { ReadingSheet } from './types'

function sheet(changes: Partial<ReadingSheet> = {}): ReadingSheet {
  return { summary: '', review: '', quotes: [], customSections: [], ...changes }
}

const at = (y: number) => ({ x: 0, y, level: 1 })

describe('sheetPreview', () => {
  it('gives nothing for an empty sheet', () => {
    expect(sheetPreview(sheet())).toBeUndefined()
    expect(
      sheetPreview(sheet({ review: '  \n', summary: 'old', customSections: [{ id: 'c', title: 'Lieux', content: '' }] })),
    ).toBeUndefined()
  })

  it('takes the first written section of a sheet never rearranged', () => {
    const quotes = [{ id: 'q1', text: 'Un' }, { id: 'q2', text: 'Deux' }]
    expect(sheetPreview(sheet({ review: ' Bien. ', quotes }))).toMatchObject({ text: 'Bien.', paper: 'ruled' })
    expect(sheetPreview(sheet({ quotes }))).toMatchObject({ text: 'Un\nDeux', paper: 'kraft' })
  })

  it('takes the highest piece of the page, text or picture', () => {
    const base = sheet({ review: 'Bien.', images: [{ id: 'i', caption: '' }] })
    expect(sheetPreview({ ...base, places: { review: at(200), i: at(10) } })).toEqual({ kind: 'picture', imageId: 'i' })
    expect(sheetPreview({ ...base, places: { review: at(5), i: at(10) } })).toMatchObject({ kind: 'text' })
  })

  it('skips an empty paper glued above the others', () => {
    const s = sheet({ quotes: [{ id: 'q', text: 'Un' }], places: { review: at(0), quotes: at(300) } })
    expect(sheetPreview(s)).toMatchObject({ text: 'Un' })
  })

  it('puts the pieces without a place after the others', () => {
    const s = sheet({ review: 'Bien.', images: [{ id: 'i', caption: '' }], places: { i: at(900) } })
    expect(sheetPreview(s)).toEqual({ kind: 'picture', imageId: 'i' })
    expect(sheetPreview({ ...s, places: undefined })).toMatchObject({ text: 'Bien.' })
  })

  it('keeps the paper and the color of the piece', () => {
    const customSections = [
      { id: 'a', title: 'A', content: '' },
      { id: 'b', title: 'B', content: 'Texte' },
    ]
    expect(sheetPreview(sheet({ customSections }))).toEqual({ kind: 'text', text: 'Texte', paper: 'tint', tint: 1 })
    expect(sheetPreview(sheet({ customSections, looks: { b: { paper: 'grid', color: 'mint' } } }))).toMatchObject({
      paper: 'grid',
      color: 'mint',
    })
  })

  it('cuts a long text', () => {
    const preview = sheetPreview(sheet({ review: 'a'.repeat(PREVIEW_LENGTH + 50) }))
    expect(preview?.kind === 'text' && preview.text.length).toBe(PREVIEW_LENGTH)
  })
})
