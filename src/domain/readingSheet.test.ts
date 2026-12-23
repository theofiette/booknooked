import { describe, expect, it } from 'vitest'
import { emptyReadingSheet } from './book'
import {
  addBlock,
  addPaper,
  addSheetImage,
  blockPlaces,
  isSheetEmpty,
  missingPapers,
  placeBlocks,
  removeBlock,
  removePaper,
  removeSheetImage,
  renamePaper,
  setBlockText,
  setImageCaption,
  startingPapers,
} from './readingSheet'
import type { ReadingSheet } from './types'

/** Lists the ids of a sheet's papers. */
const paperIds = (sheet: ReadingSheet) => sheet.papers.map((p) => p.id)

/** Gives the blocks of the paper « Avis ». */
const reviewBlocks = (sheet: ReadingSheet) => sheet.papers.find((p) => p.id === 'review')?.blocks

describe('papers', () => {
  it('starts with « Avis » and « Citations », one empty block each', () => {
    expect(startingPapers()).toEqual([
      { id: 'review', title: 'Avis', blocks: [{ id: 'first', text: '' }] },
      { id: 'quotes', title: 'Citations', blocks: [{ id: 'first', text: '' }] },
    ])
  })

  it('adds a paper last, with one empty block', () => {
    const sheet = addPaper(emptyReadingSheet(), ' Playlist ', 'p')
    expect(sheet.papers.at(-1)).toEqual({ id: 'p', title: 'Playlist', blocks: [{ id: 'first', text: '' }] })
  })

  it('ignores a paper without title or already there', () => {
    const sheet = emptyReadingSheet()
    expect(addPaper(sheet, '  ', 'p')).toBe(sheet)
    expect(addPaper(sheet, 'Avis', 'review')).toBe(sheet)
  })

  it('renames any paper, keeping the title when blank', () => {
    const sheet = renamePaper(emptyReadingSheet(), 'review', ' Mon avis ')
    expect(sheet.papers[0]?.title).toBe('Mon avis')
    expect(renamePaper(sheet, 'review', ' ')).toBe(sheet)
  })

  it('removes a paper with its texts, its place and its look, then puts it back empty', () => {
    const place = { x: 0, y: 0, level: 1 }
    const full: ReadingSheet = {
      ...setBlockText(emptyReadingSheet(), 'review', 'first', 'Beau'),
      places: { review: place, quotes: place },
      looks: { review: { paper: 'grid' } },
    }
    const sheet = removePaper(full, 'review')
    expect(sheet).toMatchObject({ places: { quotes: place }, looks: {} })
    expect(sheet.places).not.toHaveProperty('review')
    expect(paperIds(sheet)).toEqual(['quotes'])
    const [missing, ...others] = missingPapers(sheet)
    expect(others).toEqual([])
    const back = addPaper(sheet, missing!.title, missing!.id)
    expect(paperIds(back)).toEqual(['quotes', 'review'])
    expect(reviewBlocks(back)).toEqual([{ id: 'first', text: '' }])
    expect(missingPapers(back)).toEqual([])
  })
})

describe('blocks', () => {
  it('adds a block to one paper, writes in it and removes it', () => {
    let sheet = setBlockText(addBlock(emptyReadingSheet(), 'review', 'b'), 'review', 'b', 'Texte')
    expect(reviewBlocks(sheet)).toEqual([
      { id: 'first', text: '' },
      { id: 'b', text: 'Texte' },
    ])
    expect(sheet.papers[1]?.blocks).toHaveLength(1)
    sheet = removeBlock(removeBlock(sheet, 'review', 'first'), 'review', 'b')
    expect(reviewBlocks(sheet)).toEqual([])
  })

  it('does not bring back a deleted block when its last text is saved', () => {
    const sheet = removeBlock(emptyReadingSheet(), 'review', 'first')
    expect(setBlockText(sheet, 'review', 'first', 'Trop tard')).toEqual(sheet)
  })

  it('moves blocks without touching the others', () => {
    const place = { x: 0.5, y: 24, width: 0.5, level: 1 }
    const sheet = placeBlocks(addBlock(emptyReadingSheet(), 'review', 'b'), 'review', { b: place })
    expect(reviewBlocks(sheet)).toEqual([
      { id: 'first', text: '' },
      { id: 'b', text: '', place },
    ])
    expect(blockPlaces(reviewBlocks(sheet) ?? [])).toEqual({ b: place })
    expect(blockPlaces(reviewBlocks(setBlockText(sheet, 'review', 'b', 'Texte')) ?? [])).toEqual({ b: place })
  })
})

describe('pictures', () => {
  it('adds a picture, changes its caption and removes it with its place', () => {
    let sheet = addSheetImage(addSheetImage(emptyReadingSheet(), 'i1'), 'i2')
    sheet = setImageCaption(sheet, 'i1', 'Pemberley')
    expect(sheet.images).toEqual([{ id: 'i1', caption: 'Pemberley' }, { id: 'i2', caption: '' }])
    sheet = removeSheetImage({ ...sheet, places: { i1: { x: 0, y: 0, level: 1 } } }, 'i1')
    expect(sheet.images).toEqual([{ id: 'i2', caption: '' }])
    expect(sheet.places).toEqual({})
  })
})

describe('isSheetEmpty', () => {
  const paper = (text: string) => ({ id: 'c', title: 'Lieux', blocks: [{ id: 'b1', text: '' }, { id: 'b2', text }] })

  it('is true without any content, even with papers and tags on the page', () => {
    expect(isSheetEmpty({ summary: 'Résumé', papers: [] })).toBe(true)
    expect(
      isSheetEmpty({
        summary: '',
        papers: [...startingPapers(), paper(' \n')],
        images: [],
        places: { 'tag:t': { x: 0, y: 0, level: 1 } },
      }),
    ).toBe(true)
  })

  it('is false as soon as a text or a picture is there', () => {
    expect(isSheetEmpty({ summary: '', papers: [paper('Bath')] })).toBe(false)
    expect(isSheetEmpty({ summary: '', papers: [], images: [{ id: 'i', caption: '' }] })).toBe(false)
  })
})
