import { useRef, useState, type ChangeEvent } from 'react'
import { readLibrary, replaceLibrary } from '../db/library'
import type { BackupFile } from '../domain/types'
import {
  backupFileName,
  buildBackup,
  downloadBackup,
  InvalidBackupError,
  parseBackup,
} from '../services/backup'
import { Button } from './Button'
import { ConfirmDialog } from './ConfirmDialog'
import { SettingsActions, SettingsSection, SettingsText } from './SettingsSection'

/** The line shown under the buttons after an action. */
interface Result {
  text: string
  error: boolean
}

/**
 * Writes a number of books in French.
 * In: the count. Out: « 0 livre », « 1 livre », « 53 livres ». Effects: none.
 */
function bookCount(count: number): string {
  return `${count} livre${count > 1 ? 's' : ''}`
}

// BackupSettings
// Inputs: none.
// Output: the « Sauvegarde » section: a button that downloads the whole
// library as a dated JSON file, and one that picks such a file. A valid
// file asks for a confirmation before replacing everything; an invalid
// one shows a message and changes nothing.
// Effects: database (reads everything; replaces everything on import);
// downloads a file; reads the chosen file.
export function BackupSettings() {
  const fileInput = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<BackupFile | null>(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<Result | null>(null)

  // exportLibrary
  // In: nothing. Out: nothing. Effects: reads the database, downloads the
  // file; shows a message if it fails.
  async function exportLibrary() {
    setBusy(true)
    setResult(null)
    try {
      const now = new Date()
      downloadBackup(buildBackup(await readLibrary(), now), backupFileName(now))
    } catch (error) {
      console.error('Could not export the library', error)
      setResult({ text: 'L’export a échoué. Réessaie.', error: true })
    } finally {
      setBusy(false)
    }
  }

  // chooseFile
  // In: the change event of the file field. Out: nothing.
  // Effects: reads the file; opens the confirmation if it is valid, else
  // shows why nothing happened.
  async function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) {
      return
    }
    setResult(null)
    try {
      setPending(parseBackup(await file.text()))
    } catch (error) {
      console.error('Could not read the backup', error)
      setResult({
        text:
          error instanceof InvalidBackupError
            ? 'Ce fichier n’est pas une sauvegarde BookNooked valide. Rien n’a été modifié.'
            : 'Impossible de lire ce fichier. Rien n’a été modifié.',
        error: true,
      })
    } finally {
      // Lets the user pick the same file again.
      input.value = ''
    }
  }

  // importBackup
  // In: the checked backup. Out: nothing. Effects: database (replaces
  // everything); closes the confirmation and shows the result.
  async function importBackup(backup: BackupFile) {
    setPending(null)
    setBusy(true)
    try {
      await replaceLibrary(backup)
      setResult({ text: `Sauvegarde importée : ${bookCount(backup.books.length)}.`, error: false })
    } catch (error) {
      console.error('Could not import the backup', error)
      setResult({ text: 'L’import a échoué. Rien n’a été modifié.', error: true })
    } finally {
      setBusy(false)
    }
  }

  return (
    <SettingsSection title="Sauvegarde">
      <SettingsText>
        Tes livres sont gardés seulement dans ce navigateur. Exporte-les de temps en temps pour ne pas les perdre.
      </SettingsText>
      <SettingsActions>
        <Button type="button" disabled={busy} onClick={() => void exportLibrary()}>
          Exporter mes données
        </Button>
        <Button type="button" disabled={busy} onClick={() => fileInput.current?.click()}>
          Importer une sauvegarde
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          aria-label="Fichier de sauvegarde"
          hidden
          onChange={(e) => void chooseFile(e)}
        />
      </SettingsActions>
      {result && (
        <SettingsText role={result.error ? 'alert' : 'status'} $error={result.error}>
          {result.text}
        </SettingsText>
      )}
      {pending && (
        <ConfirmDialog
          message={`Remplacer toute ta bibliothèque par cette sauvegarde du ${new Date(pending.exportedAt).toLocaleDateString('fr-FR')} (${bookCount(pending.books.length)}) ? Tes données actuelles seront effacées.`}
          choices={[{ label: 'Remplacer', onChoose: () => void importBackup(pending) }]}
          onCancel={() => setPending(null)}
        />
      )}
    </SettingsSection>
  )
}
