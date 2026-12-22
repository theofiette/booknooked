import { useState, type FormEvent } from 'react'
import styled from 'styled-components'
import type { NameProblem } from '../domain/tagColors'
import { Button, TextButton } from './Button'
import { Input } from './Field'

/** French message of each name problem. */
const PROBLEM_MESSAGES: Readonly<Record<Exclude<NameProblem, undefined>, string>> = {
  empty: 'Le nom est vide.',
  taken: 'Ce nom existe déjà.',
}

// NameForm
// Inputs: label, the field's name for screen readers and its placeholder;
// initial, the starting text; submitLabel, the button text (« Créer »,
// « Enregistrer »…); check, which tells whether a name can be used;
// onSubmit, called with the trimmed name when it is valid; onCancel
// (optional), shown as « Annuler »; clearOnSubmit, empties the field after
// a valid name (to create several in a row).
// Output: a one-line form: text field and button, with a French message
// when the name is empty or already taken.
// Effects: none besides calling onSubmit and onCancel.
export function NameForm({
  label,
  initial = '',
  submitLabel,
  check,
  onSubmit,
  onCancel,
  clearOnSubmit = false,
}: {
  label: string
  initial?: string
  submitLabel: string
  check: (name: string) => NameProblem
  onSubmit: (name: string) => void
  onCancel?: () => void
  clearOnSubmit?: boolean
}) {
  const [name, setName] = useState(initial)
  const [problem, setProblem] = useState<NameProblem>(undefined)

  // handleSubmit
  // In: the submit event. Out: nothing.
  // Effects: shows the problem, or calls onSubmit with the trimmed name.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const found = check(name)
    setProblem(found)
    if (found === undefined) {
      onSubmit(name.trim())
      if (clearOnSubmit) {
        setName('')
      }
    }
  }

  return (
    <Form onSubmit={handleSubmit} noValidate>
      <Line>
        <Input
          aria-label={label}
          placeholder={label}
          value={name}
          onChange={(e) => {
            setName(e.target.value)
            setProblem(undefined)
          }}
        />
        <Button type="submit">{submitLabel}</Button>
        {onCancel && (
          <TextButton type="button" onClick={onCancel}>
            Annuler
          </TextButton>
        )}
      </Line>
      {problem && <ErrorText role="alert">{PROBLEM_MESSAGES[problem]}</ErrorText>}
    </Form>
  )
}

const Form = styled.form`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.xs};
`

const Line = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.sm};
`

const ErrorText = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.colors.error};
  font-size: ${({ theme }) => theme.fontSizes.small};
`
