/// <reference types="node" />
// Tries the move to the V2 on a copy of a real backup, on the computer of
// the person who runs it:
//   SAUVEGARDE=~/copie.json npm run test:sauvegarde
// The file is only read. Nothing of it is written, sent or shown, but the
// number of rows and, on a failure, the ids concerned. Without a file, the
// tests are skipped.

import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buildBackup, parseBackup } from '../services/backup'
import { leaveV1, losses, read, v1Database } from '../test/v1Database'
import { BookNookedDatabase } from './database'
import { readLibrary, replaceLibrary } from './library'
import { copyBeforeUpgrade, readCopy, SafetyCopyDatabase } from './safetyCopy'

const path = process.env.SAUVEGARDE
const NAME = 'real-backup-test'

if (!path) {
  describe.skip('real backup', () => it('needs a file: SAUVEGARDE=~/copie.json npm run test:sauvegarde', () => {}))
} else {
  const backup = parseBackup(readFileSync(path, 'utf8'))
  const { books, tags, tagCategories, images } = backup
  const size = `${books.length} books, ${tags.length} tags, ${tagCategories.length} categories, ${images.length} pictures`

  describe(`real backup: ${size}`, () => {
    it('is copied, moves to the V2 and back to the V1 without any loss', async () => {
      await leaveV1(NAME, backup)

      const copies = new SafetyCopyDatabase('real-backup-copies')
      expect(await copyBeforeUpgrade(new BookNookedDatabase(NAME), copies)).toBe(true)
      expect(losses(backup, parseBackup(JSON.stringify(await readCopy(3, copies))))).toEqual([])

      const v2 = new BookNookedDatabase(NAME)
      await v2.open()
      expect(v2.verno).toBe(4)
      expect(losses(backup, await read(v2))).toEqual([])
      v2.close()

      const back = v1Database(NAME)
      await back.open()
      expect(losses(backup, await read(back))).toEqual([])
      back.close()
    })

    it('is imported, then exported, without any loss', async () => {
      await replaceLibrary(backup)
      const exported = parseBackup(JSON.stringify(buildBackup(await readLibrary(), new Date())))
      expect(losses(backup, exported)).toEqual([])
    })
  })
}
