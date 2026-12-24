import 'fake-indexeddb/auto'
import { Dexie } from 'dexie'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { parseBackup } from '../services/backup'
import format1 from '../test/v1-backup-format-1.json'
import format2 from '../test/v1-backup-format-2.json'
import { leaveV1, losses, read, v1Database } from '../test/v1Database'
import { BookNookedDatabase } from './database'
import { copyBeforeUpgrade, findV1Copy, readCopy, SafetyCopyDatabase } from './safetyCopy'

const NAME = 'copy-test-library'
const NOW = new Date('2026-12-31T10:00:00.000Z')
let copies: SafetyCopyDatabase

beforeEach(() => {
  copies = new SafetyCopyDatabase('copy-test-copies')
})

afterEach(async () => {
  vi.restoreAllMocks()
  await copies.delete()
  await Dexie.delete(NAME)
})

describe('copyBeforeUpgrade', () => {
  it('copies the whole V1 as a backup that can be imported', async () => {
    await leaveV1(NAME, format2)
    expect(await copyBeforeUpgrade(new BookNookedDatabase(NAME), copies, NOW)).toBe(true)
    expect(await findV1Copy(copies)).toEqual({ id: 3, copiedAt: NOW.toISOString() })
    const backup = await readCopy(3, copies)
    expect(backup).toEqual({ ...format2, exportedAt: NOW.toISOString() })
    expect(losses(format2, parseBackup(JSON.stringify(backup)))).toEqual([])
  })

  it('does not upgrade the library itself', async () => {
    await leaveV1(NAME, format2)
    await copyBeforeUpgrade(new BookNookedDatabase(NAME), copies, NOW)
    const asItIs = new Dexie(NAME)
    await asItIs.open()
    expect(asItIs.verno).toBe(3)
    asItIs.close()
  })

  it('does nothing on the first launch', async () => {
    expect(await copyBeforeUpgrade(new BookNookedDatabase(NAME), copies, NOW)).toBe(false)
    expect(await findV1Copy(copies)).toBeNull()
    expect(await Dexie.exists(NAME)).toBe(false)
  })

  it('does nothing once the library is up to date, and keeps the first copy', async () => {
    await leaveV1(NAME, format2)
    await copyBeforeUpgrade(new BookNookedDatabase(NAME), copies, NOW)
    const v2 = new BookNookedDatabase(NAME)
    await v2.open()
    await v2.books.clear()
    v2.close()
    expect(await copyBeforeUpgrade(new BookNookedDatabase(NAME), copies, new Date())).toBe(false)
    expect((await readCopy(3, copies)).books).toHaveLength(format2.books.length)
  })

  it('makes the copy again when the upgrade did not go through', async () => {
    await leaveV1(NAME, format2)
    await copyBeforeUpgrade(new BookNookedDatabase(NAME), copies, new Date('2026-12-30T10:00:00.000Z'))
    const v1 = v1Database(NAME)
    await v1.table('books').delete('book-9')
    v1.close()
    await copyBeforeUpgrade(new BookNookedDatabase(NAME), copies, NOW)
    expect((await findV1Copy(copies))?.copiedAt).toBe(NOW.toISOString())
    expect((await readCopy(3, copies)).books).toHaveLength(format2.books.length - 1)
  })

  it('copies the oldest databases too, in the format of their time', async () => {
    const old = new Dexie(NAME)
    old.version(1).stores({ books: 'id', tagCategories: 'id', tags: 'id' })
    await old.table('books').bulkAdd(format1.books)
    old.close()
    await copyBeforeUpgrade(new BookNookedDatabase(NAME), copies, NOW)
    const backup = await readCopy(1, copies)
    expect(backup).toMatchObject({ schemaVersion: 1, books: format1.books, images: [] })
    expect(parseBackup(JSON.stringify(backup)).books).toHaveLength(format1.books.length)
  })

  it('throws when the browser refuses the copy, and leaves the library and the earlier copy alone', async () => {
    await leaveV1(NAME, format2)
    await copyBeforeUpgrade(new BookNookedDatabase(NAME), copies, NOW)
    // The second of the two writes fails: neither must stay.
    vi.spyOn(copies.copies, 'put').mockRejectedValue(new DOMException('Full', 'QuotaExceededError'))
    await expect(copyBeforeUpgrade(new BookNookedDatabase(NAME), copies, new Date())).rejects.toThrow('Full')
    expect((await readCopy(3, copies)).exportedAt).toBe(NOW.toISOString())
    const v1 = v1Database(NAME)
    await v1.open()
    expect(losses(format2, await read(v1))).toEqual([])
    v1.close()
  })

  it('knows the format of every version that can be upgraded', async () => {
    for (let version = 1; version < new BookNookedDatabase().verno; version++) {
      const old = new Dexie(NAME)
      old.version(version).stores({ books: 'id' })
      await old.open()
      old.close()
      expect(await copyBeforeUpgrade(new BookNookedDatabase(NAME), copies, NOW)).toBe(true)
      await Dexie.delete(NAME)
    }
  })
})

describe('readCopy', () => {
  it('throws when there is no such copy', async () => {
    await expect(readCopy(3, copies)).rejects.toThrow('No safety copy')
  })
})
