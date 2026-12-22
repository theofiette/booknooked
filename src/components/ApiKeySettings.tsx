import { useId, useState, type FormEvent } from 'react'
import { loadApiKey, saveApiKey } from '../services/apiKey'
import { Button, TextButton } from './Button'
import { Field, Input } from './Field'
import { SettingsActions, SettingsSection, SettingsText } from './SettingsSection'

// ApiKeySettings
// Inputs: none.
// Output: the « Recherche Google Books » section: a masked field with the
// saved key, « Enregistrer » and « Effacer », and the result of the last
// action.
// Effects: reads and writes the key in this browser (localStorage).
export function ApiKeySettings() {
  const inputId = useId()
  const [saved, setSaved] = useState(() => loadApiKey())
  const [value, setValue] = useState(saved)
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)

  // store
  // In: the key to save ('' to erase it) and the message to show then.
  // Out: nothing. Effects: writes localStorage; updates the field.
  function store(key: string, doneMessage: string) {
    try {
      const stored = saveApiKey(key)
      setSaved(stored)
      setValue(stored)
      setMessage(doneMessage)
      setFailed(false)
    } catch (error) {
      console.error('Could not save the Google Books key', error)
      setMessage('La modification de la clé a échoué. Réessaie.')
      setFailed(true)
    }
  }

  // handleSubmit
  // In: the submit event. Out: nothing. Effects: saves the typed key.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    store(value, 'Clé enregistrée.')
  }

  return (
    <SettingsSection title="Recherche Google Books">
      <SettingsText>
        Cette clé sert à chercher des livres. Elle reste dans ce navigateur et n’est jamais mise dans l’export.
      </SettingsText>
      <form onSubmit={handleSubmit}>
        <Field label="Clé Google Books" htmlFor={inputId}>
          <Input
            id={inputId}
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={value}
            onChange={(e) => {
              setValue(e.target.value)
              setMessage('')
            }}
          />
          <SettingsActions>
            <Button type="submit" disabled={value.trim() === '' || value.trim() === saved}>
              Enregistrer
            </Button>
            {saved !== '' && (
              <TextButton type="button" onClick={() => store('', 'Clé effacée.')}>
                Effacer
              </TextButton>
            )}
          </SettingsActions>
        </Field>
      </form>
      {message && (
        <SettingsText role={failed ? 'alert' : 'status'} $error={failed}>
          {message}
        </SettingsText>
      )}
    </SettingsSection>
  )
}
