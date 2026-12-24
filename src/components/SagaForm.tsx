import { useId, useState, type FormEvent } from 'react'
import styled from 'styled-components'
import { parseTotal } from '../domain/sagas'
import type { NameProblem } from '../domain/tagColors'
import type { Saga } from '../domain/types'
import { Button, TextButton } from './Button'
import { Field, Input } from './Field'

/** French message of each name problem. */
export const NAME_MESSAGES: Readonly<Record<Exclude<NameProblem, undefined>, string>> = {
  empty: 'Le nom est vide.',
  taken: 'Ce nom existe déjà.',
}

export const TOTAL_MESSAGE = 'Le nombre de tomes doit être un nombre entier de 1 à 999.'

// SagaForm
// Inputs: saga, the saga to change; check, which tells whether a name can be
// used; onSave, called with the trimmed name and the number of volumes
// (undefined = unknown) when both are valid; onCancel; onDelete, called on « Supprimer la saga ».
// Output: the fields « Saga » and « Nombre de tomes » (may be empty), with a
// message under the one that is wrong, « Enregistrer », « Annuler » and
// « Supprimer la saga ».
// Effects: none besides calling the handlers.
export function SagaForm({
  saga,
  check,
  onSave,
  onCancel,
  onDelete,
}: {
  saga: Saga
  check: (name: string) => NameProblem
  onSave: (values: Pick<Saga, 'name' | 'total'>) => void
  onCancel: () => void
  onDelete: () => void
}) {
  const nameId = useId()
  const totalId = useId()
  const [name, setName] = useState(saga.name)
  const [total, setTotal] = useState(saga.total === undefined ? '' : String(saga.total))
  const [nameError, setNameError] = useState<string>()
  const [totalError, setTotalError] = useState<string>()

  // handleSubmit
  // In: the submit event. Out: nothing.
  // Effects: shows what is wrong, or calls onSave.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const problem = check(name)
    const volumes = parseTotal(total)
    setNameError(problem && NAME_MESSAGES[problem])
    setTotalError(volumes === null ? TOTAL_MESSAGE : undefined)
    if (problem === undefined && volumes !== null) {
      onSave({ name: name.trim(), total: volumes })
    }
  }

  return (
    <Form onSubmit={handleSubmit} noValidate>
      <Field label="Saga" htmlFor={nameId} error={nameError}>
        <Input id={nameId} value={name} onChange={(e) => setName(e.target.value)} autoFocus />
      </Field>
      <Field label="Nombre de tomes" htmlFor={totalId} error={totalError}>
        <TotalInput id={totalId} inputMode="numeric" value={total} onChange={(e) => setTotal(e.target.value)} />
      </Field>
      <Actions>
        <Button type="submit">Enregistrer</Button>
        <TextButton type="button" onClick={onCancel}>
          Annuler
        </TextButton>
      </Actions>
      <Actions>
        <TextButton type="button" onClick={onDelete}>
          Supprimer la saga
        </TextButton>
      </Actions>
    </Form>
  )
}

const Form = styled.form`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.sm};
  width: 100%;

  & ${Input} {
    min-width: 0;
  }
`

const TotalInput = styled(Input)`
  width: ${({ theme }) => theme.layout.sagaTotalWidth};
`

const Actions = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.md};
`
