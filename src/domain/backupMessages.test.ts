import { describe, expect, it } from 'vitest'
import { safetyCopyText, bookCount, importQuestion, lastExportText } from './backupMessages'

describe('bookCount', () => {
  it('uses the plural from 2', () => {
    expect([0, 1, 2].map(bookCount)).toEqual(['0 livre', '1 livre', '2 livres'])
  })
})

describe('importQuestion', () => {
  const at = '2026-12-22T12:00:00.000Z'

  it('gives both numbers of books', () => {
    expect(importQuestion(at, 12, 53)).toBe(
      'Remplacer toute la bibliothèque par cette sauvegarde du 22/12/2026 (12 livres) ? Les 53 livres actuels seront effacés.',
    )
  })

  it('handles one book, none, and a number not known yet', () => {
    expect(importQuestion(at, 12, 1)).toContain('Le livre actuel sera effacé.')
    expect(importQuestion(at, 12, 0)).toContain('Les données actuelles seront effacées.')
    expect(importQuestion(at, 12, undefined)).toContain('Les données actuelles seront effacées.')
  })
})

describe('lastExportText', () => {
  it('writes the date in full, or says there is none', () => {
    expect(lastExportText(new Date(2026, 11, 22))).toBe('Dernier export : 22 décembre 2026')
    expect(lastExportText(null)).toBe('Aucun export pour l’instant.')
  })
})

describe('safetyCopyText', () => {
  it('gives the date of the copy', () => {
    expect(safetyCopyText(new Date(2026, 11, 31))).toBe(
      'Une copie faite juste avant la mise à jour du 31 décembre 2026 est gardée dans ce navigateur.',
    )
  })
})
