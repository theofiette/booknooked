import { useId, useState, type FormEvent } from 'react'
import styled from 'styled-components'
import { loadApiKey, saveApiKey } from '../services/apiKey'
import { checkApiKey } from '../services/googleBooks'
import { Button, TextButton } from './Button'
import { Field, Input } from './Field'
import { SettingsActions, SettingsSection, SettingsText } from './SettingsSection'

// ApiKeySettings
// Inputs: none.
// Output: the « Recherche Google Books » section: a masked field with the
// saved key, « Enregistrer » and « Effacer », and the result of the last
// action.
// Effects: reads and writes the key in this browser (localStorage);
// network (tests a new key with a tiny search before saving it).
export function ApiKeySettings() {
  const inputId = useId()
  const [saved, setSaved] = useState(() => loadApiKey())
  const [value, setValue] = useState(saved)
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)
  const [checking, setChecking] = useState(false)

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
      setMessage('La modification de la clé a échoué. Réessayer.')
      setFailed(true)
    }
  }

  // handleSubmit
  // In: the submit event. Out: nothing. Effects: network (tests the typed
  // key), then saves it, unless Google Books refuses it: a refused key would
  // replace a working one. Without an answer, the key is saved untested.
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const key = value.trim()
    setChecking(true)
    setMessage('Test de la clé…')
    setFailed(false)
    const check = await checkApiKey(key)
    setChecking(false)
    if (check === 'refused') {
      setMessage('Google Books refuse cette clé : elle n’a pas été enregistrée. Vérifier qu’elle est copiée en entier.')
      setFailed(true)
      return
    }
    store(
      key,
      check === 'accepted'
        ? 'Clé testée et enregistrée.'
        : 'Clé enregistrée, mais pas testée : Google Books ne répond pas.',
    )
  }

  return (
    <SettingsSection title="Recherche Google Books">
      <Form onSubmit={(e) => void handleSubmit(e)}>
        <Field label="Clé Google Books" htmlFor={inputId}>
          <Input
            id={inputId}
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={value}
            readOnly={checking}
            onChange={(e) => {
              setValue(e.target.value)
              setMessage('')
            }}
          />
        </Field>
        <SettingsActions>
          <Button type="submit" disabled={checking || value.trim() === '' || value.trim() === saved}>
            Enregistrer
          </Button>
          {saved !== '' && !checking && (
            <TextButton type="button" onClick={() => store('', 'Clé effacée.')}>
              Effacer
            </TextButton>
          )}
        </SettingsActions>
      </Form>
      {message && (
        <SettingsText role={failed ? 'alert' : 'status'} $error={failed}>
          {message}
        </SettingsText>
      )}
    </SettingsSection>
  )
}

const Form = styled.form`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.md};
`
