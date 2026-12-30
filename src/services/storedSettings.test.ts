// Names and contents of what the V1 keeps in the browser outside the
// database. They are written here by hand, not imported: the V2 must find
// what the V1 left, so a failing test means the app must change, not this file.
// The whimsical choice is not among them: it is the only look of the V2.

import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadApiKey, saveApiKey } from './apiKey'
import { dropDraft, keepDraft, loadDrafts } from './drafts'
import { loadLastExport, saveLastExport } from './lastExport'

/** What a V1 leaves in localStorage. */
const LEFT_BY_V1: Readonly<Record<string, string>> = {
  'booknooked.googleBooksApiKey': 'abc123',
  'booknooked.lastExportAt': '2026-12-23T20:00:00.000Z',
  'booknooked.draft:["book-1","review","first"]':
    '{"bookId":"book-1","paperId":"review","blockId":"first","text":"En cours"}',
}
const draft = { bookId: 'book-1', paperId: 'review', blockId: 'first', text: 'En cours' }

/** Puts a localStorage in place. In: its entries. Out: the entries, live. Effects: replaces the global one. */
function installStorage(content: Readonly<Record<string, string>>): Map<string, string> {
  const entries = new Map(Object.entries(content))
  vi.stubGlobal('localStorage', {
    getItem: (name: string) => entries.get(name) ?? null,
    setItem: (name: string, value: string) => void entries.set(name, value),
    removeItem: (name: string) => void entries.delete(name),
    key: (index: number) => [...entries.keys()][index] ?? null,
    get length() {
      return entries.size
    },
  })
  return entries
}

afterEach(() => vi.unstubAllGlobals())

describe('settings left by the V1', () => {
  it('are all found', () => {
    installStorage(LEFT_BY_V1)
    expect(loadApiKey()).toBe('abc123')
    expect(loadLastExport()?.toISOString()).toBe('2026-12-23T20:00:00.000Z')
    expect(loadDrafts()).toEqual([draft])
  })

  it('are written the same way', () => {
    const entries = installStorage({})
    saveApiKey('abc123')
    saveLastExport(new Date('2026-12-23T20:00:00.000Z'))
    keepDraft(draft)
    expect(Object.fromEntries(entries)).toEqual(LEFT_BY_V1)
  })

  it('lets a draft of the V1 be erased once saved', () => {
    const entries = installStorage(LEFT_BY_V1)
    dropDraft(draft)
    expect(entries.size).toBe(2)
  })
})
