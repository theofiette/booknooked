import { useId } from 'react'
import styled from 'styled-components'
import { canBorrow } from '../domain/status'
import type { Book } from '../domain/types'
import { useAutoSave } from '../hooks/useAutoSave'
import { parisCatalogUrl } from '../services/parisLibraries'
import { Field, TextArea } from './Field'

// LibrariesField
// Inputs: book, the book shown; onSave, called with the libraries noted, or
// undefined when the field is emptied.
// Output: « Bibliothèques », a free text as tall as its lines, without a save
// button, then a link that searches the title in the catalog of the Paris
// libraries, in a new tab. Nothing for a book already started: its text is
// kept, and comes back if the book does.
// Effects: none besides calling onSave (the caller saves).
export function LibrariesField({
  book,
  onSave,
}: {
  book: Book
  onSave: (libraries: string | undefined) => void
}) {
  return canBorrow(book.status) ? <Libraries book={book} onSave={onSave} /> : null
}

// Libraries
// Inputs, output, effects: see LibrariesField. Apart from it so that a text
// still being typed is saved when the status makes the field disappear.
function Libraries({ book, onSave }: { book: Book; onSave: (libraries: string | undefined) => void }) {
  const id = useId()
  const { text, change, flush } = useAutoSave(book.libraries ?? '', (typed) => onSave(typed.trim() || undefined))
  return (
    <Wrapper>
      <Field label="Bibliothèques" htmlFor={id}>
        <GrowingText id={id} rows={1} value={text} onChange={(e) => change(e.target.value)} onBlur={flush} />
      </Field>
      <CatalogLink href={parisCatalogUrl(book.title)} target="_blank" rel="noreferrer">
        Chercher dans les bibliothèques de Paris
      </CatalogLink>
    </Wrapper>
  )
}

const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: ${({ theme }) => theme.spacing.xs};

  & > :first-child {
    align-self: stretch;
  }
`

const GrowingText = styled(TextArea)`
  min-height: ${({ theme }) => theme.layout.controlHeight};
  /* A browser without field-sizing keeps the handle to make it taller. */
  field-sizing: content;

  @supports (field-sizing: content) {
    resize: none;
  }
`

const CatalogLink = styled.a`
  font-size: ${({ theme }) => theme.fontSizes.small};
`
