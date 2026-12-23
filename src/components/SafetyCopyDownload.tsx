import { useState } from 'react'
import { readCopy, type SafetyCopy } from '../db/safetyCopy'
import { bookCount, safetyCopyText } from '../domain/backupMessages'
import { useSafetyCopy } from '../hooks/useSafetyCopy'
import { downloadBackup, safetyCopyFileName } from '../services/backup'
import { OutlineButton } from './Button'
import { SettingsActions, SettingsText } from './SettingsSection'

// SafetyCopyDownload
// Inputs: none.
// Output: the date of the copy made before the v2 and a button that
// downloads it as a backup file, which « Importer une sauvegarde » accepts;
// nothing when there is no such copy.
// Effects: reads the database of the copies; downloads a file.
export function SafetyCopyDownload() {
  const copy = useSafetyCopy()
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ text: string; error: boolean } | null>(null)

  // download
  // In: the copy. Out: nothing. Effects: reads its content, downloads the
  // file; shows the result.
  async function download({ id, copiedAt }: SafetyCopy) {
    setBusy(true)
    setResult(null)
    try {
      const backup = await readCopy(id)
      downloadBackup(backup, safetyCopyFileName(new Date(copiedAt)))
      setResult({ text: `Copie téléchargée : ${bookCount(backup.books.length)}.`, error: false })
    } catch (error) {
      console.error('Could not download the safety copy', error)
      setResult({ text: 'Le téléchargement a échoué. Réessayer.', error: true })
    } finally {
      setBusy(false)
    }
  }

  if (!copy) {
    return null
  }
  return (
    <>
      <SettingsText>{safetyCopyText(new Date(copy.copiedAt))}</SettingsText>
      <SettingsActions>
        <OutlineButton type="button" disabled={busy} onClick={() => void download(copy)}>
          Télécharger cette copie
        </OutlineButton>
      </SettingsActions>
      {result && (
        <SettingsText role={result.error ? 'alert' : 'status'} $error={result.error}>
          {result.text}
        </SettingsText>
      )}
    </>
  )
}
