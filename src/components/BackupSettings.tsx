import { useRef, useState, type ChangeEvent } from 'react'
import { readLibrary, replaceLibrary } from '../db/library'
import { bookCount, importQuestion, lastExportText } from '../domain/backupMessages'
import type { BackupFile } from '../domain/types'
import { useBooks } from '../hooks/useBooks'
import {
  backupFileName,
  buildBackup,
  downloadBackup,
  InvalidBackupError,
  parseBackup,
} from '../services/backup'
import { dropAllDrafts } from '../services/drafts'
import { loadLastExport, saveLastExport } from '../services/lastExport'
import { Button, OutlineButton } from './Button'
import { ConfirmDialog } from './ConfirmDialog'
import { SafetyCopyDownload } from './SafetyCopyDownload'
import { SettingsActions, SettingsSection, SettingsText } from './SettingsSection'

/** The line shown under the buttons after an action. */
interface Result {
  text: string
  error: boolean
}

// BackupSettings
// Inputs: none.
// Output: the « Sauvegarde » section: a button that downloads the whole
// library as a dated JSON file, the date of the last export, and a button
// that picks such a file. A valid file asks for a confirmation before replacing everything; an invalid
// one shows a message and changes nothing. Below, the copy made before the
// v2, if there is one.
// Effects: database (reads everything; replaces everything on import);
// downloads a file; reads the chosen file; localStorage (last export).
export function BackupSettings() {
  const fileInput = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<BackupFile | null>(null)
  const [busy, setBusy] = useState(false)
  const [lastExport, setLastExport] = useState(() => loadLastExport())
  const currentCount = useBooks()?.length
  const [result, setResult] = useState<Result | null>(null)

  // exportLibrary
  // In: nothing. Out: nothing. Effects: reads the database, downloads the
  // file, saves the date of the export; shows the result.
  async function exportLibrary() {
    setBusy(true)
    setResult(null)
    try {
      const now = new Date()
      const library = await readLibrary()
      downloadBackup(buildBackup(library, now), backupFileName(now))
      saveLastExport(now)
      setLastExport(now)
      setResult({ text: `Sauvegarde téléchargée : ${bookCount(library.books.length)}.`, error: false })
    } catch (error) {
      console.error('Could not export the library', error)
      setResult({ text: 'L’export a échoué. Réessayer.', error: true })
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
  // everything); localStorage (erases the drafts); closes the confirmation
  // and shows the result.
  async function importBackup(backup: BackupFile) {
    setPending(null)
    setBusy(true)
    try {
      await replaceLibrary(backup)
      dropAllDrafts() // they belong to the library just erased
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
        Les livres sont gardés seulement dans ce navigateur. Un export régulier évite de les perdre.
      </SettingsText>
      <SettingsText>{lastExportText(lastExport)}</SettingsText>
      <SettingsActions>
        <Button type="button" disabled={busy} onClick={() => void exportLibrary()}>
          Exporter les données
        </Button>
        <OutlineButton type="button" disabled={busy} onClick={() => fileInput.current?.click()}>
          Importer une sauvegarde
        </OutlineButton>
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
      <SafetyCopyDownload />
      {pending && (
        <ConfirmDialog
          message={importQuestion(pending.exportedAt, pending.books.length, currentCount)}
          choices={[{ label: 'Remplacer', onChoose: () => void importBackup(pending) }]}
          onCancel={() => setPending(null)}
        />
      )}
    </SettingsSection>
  )
}
