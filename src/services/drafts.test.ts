import { describe, expect, it, vi } from 'vitest'
import { DRAFT_PREFIX, dropAllDrafts, dropDraft, keepDraft, loadDrafts, type Draft, type DraftStorage } from './drafts'

/** Builds a storage kept in memory. In: its first entries. */
function memoryStorage(entries = new Map<string, string>()): DraftStorage {
  return {
    getItem: (name) => entries.get(name) ?? null,
    setItem: (name, value) => void entries.set(name, value),
    removeItem: (name) => void entries.delete(name),
    key: (index) => [...entries.keys()][index] ?? null,
    get length() {
      return entries.size
    },
  }
}

const draft: Draft = { bookId: 'b1', paperId: 'review', blockId: 't1', text: 'Adoré' }

describe('drafts', () => {
  it('keep apart a text, a caption and the libraries of the same book', () => {
    const storage = memoryStorage()
    const caption: Draft = { bookId: 'b1', captionOf: 'i1', text: 'Carte' }
    const libraries: Draft = { bookId: 'b1', field: 'libraries', text: 'Italie' }
    keepDraft(draft, storage)
    keepDraft(caption, storage)
    keepDraft(libraries, storage)
    expect(loadDrafts(storage)).toEqual([draft, caption, libraries])
    dropDraft(caption, storage)
    expect(loadDrafts(storage)).toEqual([draft, libraries])
  })

  it('are read back, only the last one of each text', () => {
    const storage = memoryStorage()
    keepDraft(draft, storage)
    keepDraft({ ...draft, text: 'Adoré !' }, storage)
    keepDraft({ ...draft, blockId: 't2', text: '' }, storage)
    expect(loadDrafts(storage)).toEqual([
      { ...draft, text: 'Adoré !' },
      { ...draft, blockId: 't2', text: '' },
    ])
  })

  it('are erased once saved, but not if the text changed meanwhile', () => {
    const storage = memoryStorage()
    keepDraft({ ...draft, text: 'Adoré !' }, storage)
    dropDraft(draft, storage)
    expect(loadDrafts(storage)).toHaveLength(1)
    dropDraft({ ...draft, text: 'Adoré !' }, storage)
    expect(loadDrafts(storage)).toEqual([])
  })

  it('are all erased without touching the other entries', () => {
    const entries = new Map([['booknooked.lastExportAt', 'x']])
    const storage = memoryStorage(entries)
    keepDraft(draft, storage)
    keepDraft({ ...draft, bookId: 'b2' }, storage)
    dropAllDrafts(storage)
    expect([...entries.keys()]).toEqual(['booknooked.lastExportAt'])
  })

  it('ignore unreadable entries', () => {
    const entries = new Map([
      [`${DRAFT_PREFIX}1`, 'pas du JSON'],
      [`${DRAFT_PREFIX}2`, '{"bookId":"b1"}'],
    ])
    expect(loadDrafts(memoryStorage(entries))).toEqual([])
  })

  it('never throw when the browser blocks its storage', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const refuse = () => {
      throw new Error('blocked')
    }
    const blocked: DraftStorage = { getItem: refuse, setItem: refuse, removeItem: refuse, key: refuse, length: 1 }
    expect(() => keepDraft(draft, blocked)).not.toThrow()
    expect(() => dropDraft(draft, blocked)).not.toThrow()
    expect(() => dropAllDrafts(blocked)).not.toThrow()
    expect(loadDrafts(blocked)).toEqual([])
    log.mockRestore()
  })
})
