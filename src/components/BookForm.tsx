import { useId, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import styled from 'styled-components'
import type { AddedBookPageState } from '../app/listReturn'
import { bookPath } from '../app/routes'
import {
  validateBookForm,
  type BookFormErrors,
  type BookFormValues,
} from '../domain/bookForm'
import { dayOf } from '../domain/readingDates'
import { isBookStatus, STATUS_LABELS } from '../domain/status'
import { BOOK_STATUSES, type Book } from '../domain/types'
import { BookCover } from './BookCover'
import { Button, TextButton } from './Button'
import { Field, Input, Select, TextArea } from './Field'

// BookForm
// Inputs: values, the current form values; onChange, called with the new
// values on every keystroke; duplicate, the book of the library this one
// would duplicate (if any); saving, true while the book is being saved;
// onSubmit, called with valid values when the user saves; mode, 'add'
// (new book, default) or 'edit' (book page); onCancel, shown as
// « Annuler » in edit mode; duplicateLinkState, handed to the page of the
// existing book, for its « Retour » (optional).
// Output: every field of the book (prefilled or empty), the starting
// status when adding (with its last day for a book already read), and "Enregistrer". When a duplicate exists, the
// button is disabled and a message links to the existing book. Errors
// appear after the first save attempt. When adding, the cursor starts in
// the title.
// Effects: navigation when the "existing book" link is clicked.
export function BookForm({
  values,
  onChange,
  duplicate,
  saving,
  onSubmit,
  mode = 'add',
  onCancel,
  duplicateLinkState,
}: {
  values: BookFormValues
  onChange: (values: BookFormValues) => void
  duplicate: Book | undefined
  saving: boolean
  onSubmit: (values: BookFormValues) => void
  mode?: 'add' | 'edit'
  onCancel?: () => void
  duplicateLinkState?: AddedBookPageState
}) {
  const [errors, setErrors] = useState<BookFormErrors>({})
  const [attempted, setAttempted] = useState(false)
  const ids = {
    title: useId(),
    authors: useId(),
    status: useId(),
    endDate: useId(),
    coverUrl: useId(),
    pageCount: useId(),
    language: useId(),
    publishedDate: useId(),
    description: useId(),
  }

  // update
  // In: the field to change and its new text. Out: nothing.
  // Effects: calls onChange; re-checks the form after a first attempt.
  function update(field: Exclude<keyof BookFormValues, 'googleBooksId' | 'status'>, text: string) {
    const next = { ...values, [field]: text }
    onChange(next)
    if (attempted) {
      setErrors(validateBookForm(next, dayOf(new Date())))
    }
  }

  // handleSubmit
  // In: the submit event. Out: nothing.
  // Effects: shows the errors, or calls onSubmit when the form is valid.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const found = validateBookForm(values, dayOf(new Date()))
    setErrors(found)
    setAttempted(true)
    if (Object.keys(found).length === 0 && !duplicate) {
      onSubmit(values)
    }
  }

  return (
    <Form onSubmit={handleSubmit} noValidate>
      <Columns>
        <BookCover url={values.coverUrl.trim() || undefined} title={values.title} size="preview" />
        <Fields>
          <Field label="Titre" htmlFor={ids.title} error={errors.title}>
            <Input
              id={ids.title}
              value={values.title}
              onChange={(e) => update('title', e.target.value)}
              autoFocus={mode === 'add'}
            />
          </Field>
          <Field label="Auteurs (séparés par des virgules)" htmlFor={ids.authors}>
            <Input
              id={ids.authors}
              value={values.authors}
              onChange={(e) => update('authors', e.target.value)}
            />
          </Field>
          {mode === 'add' && (
            <Field label="Statut" htmlFor={ids.status}>
              <Select
                id={ids.status}
                value={values.status}
                onChange={(e) => {
                  if (isBookStatus(e.target.value)) {
                    onChange({ ...values, status: e.target.value })
                    setErrors({ ...errors, endDate: undefined })
                  }
                }}
              >
                {BOOK_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {STATUS_LABELS[status]}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          {mode === 'add' && values.status === 'lu' && (
            <Field label="Terminé le" htmlFor={ids.endDate} error={errors.endDate}>
              <Input
                id={ids.endDate}
                type="date"
                value={values.endDate ?? ''}
                onChange={(e) => update('endDate', e.target.value)}
              />
            </Field>
          )}
        </Fields>
      </Columns>

      <Field label="URL de couverture" htmlFor={ids.coverUrl}>
        <Input
          id={ids.coverUrl}
          type="url"
          value={values.coverUrl}
          onChange={(e) => update('coverUrl', e.target.value)}
        />
      </Field>
      <Row>
        <Field label="Nombre de pages" htmlFor={ids.pageCount} error={errors.pageCount}>
          <Input
            id={ids.pageCount}
            inputMode="numeric"
            value={values.pageCount}
            onChange={(e) => update('pageCount', e.target.value)}
          />
        </Field>
        <Field label="Langue" htmlFor={ids.language}>
          <Input
            id={ids.language}
            placeholder="fr, en…"
            value={values.language}
            onChange={(e) => update('language', e.target.value)}
          />
        </Field>
        <Field label="Date de publication" htmlFor={ids.publishedDate}>
          <Input
            id={ids.publishedDate}
            placeholder="2023 ou 2023-05-02"
            value={values.publishedDate}
            onChange={(e) => update('publishedDate', e.target.value)}
          />
        </Field>
      </Row>
      <Field label="Résumé de l’éditeur" htmlFor={ids.description}>
        <TextArea
          id={ids.description}
          value={values.description}
          onChange={(e) => update('description', e.target.value)}
        />
      </Field>

      {duplicate && (
        <Notice role="status">
          {mode === 'add'
            ? 'Ce livre est déjà dans la bibliothèque.'
            : 'Un autre livre de la bibliothèque a déjà ce titre et cet auteur.'}{' '}
          <Link to={bookPath(duplicate.id)} state={duplicateLinkState}>Ouvrir la fiche existante</Link>
        </Notice>
      )}
      <Actions>
        {onCancel && (
          <TextButton type="button" onClick={onCancel}>
            Annuler
          </TextButton>
        )}
        <Button type="submit" disabled={saving || duplicate !== undefined}>
          Enregistrer
        </Button>
      </Actions>
    </Form>
  )
}

const Form = styled.form`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.md};
`

const Columns = styled.div`
  display: flex;
  align-items: flex-start;
  gap: ${({ theme }) => theme.spacing.lg};
`

const Fields = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.md};
`

const Row = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: ${({ theme }) => theme.spacing.md};
`

const Notice = styled.p`
  margin: 0;
  padding: ${({ theme }) => theme.spacing.md};
  border-radius: ${({ theme }) => theme.radii.control};
  background: ${({ theme }) => theme.surface.hover};

  a {
    color: inherit;
  }
`

const Actions = styled.div`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: ${({ theme }) => theme.spacing.md};
`
