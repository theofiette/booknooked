import { useId } from 'react'
import styled from 'styled-components'
import { canBorrow } from '../domain/status'
import type { Book } from '../domain/types'
import { useAutoSave } from '../hooks/useAutoSave'
import { dropDraft, keepDraft, type Draft } from '../services/drafts'
import { parisCatalogUrl } from '../services/parisLibraries'
import { Field, TextArea } from './Field'

// LibrariesField
// Inputs: book, the book shown; onSave, called with the libraries noted, or
// undefined when the field is emptied, which gives back a promise of true once
// they are saved.
// Output: « Bibliothèques », a free text as tall as its lines, without a save
// button, then a link that searches the title in the catalog of the Paris
// libraries, in a new tab. Nothing for a book already started: its text is
// kept, and comes back if the book does.
// Effects: calls onSave (the caller saves); localStorage (keeps the draft until
// it is saved).
export function LibrariesField({
  book,
  onSave,
}: {
  book: Book
  onSave: (libraries: string | undefined) => Promise<boolean>
}) {
  return canBorrow(book.status) ? <Libraries book={book} onSave={onSave} /> : null
}

// Libraries
// Inputs, output, effects: see LibrariesField. Apart from it so that a text
// still being typed is saved when the status makes the field disappear.
function Libraries({ book, onSave }: { book: Book; onSave: (libraries: string | undefined) => Promise<boolean> }) {
  const id = useId()
  const draftOf = (text: string): Draft => ({ bookId: book.id, field: 'libraries', text })
  const { text, change, flush } = useAutoSave(book.libraries ?? '', (typed) => {
    void onSave(typed.trim() || undefined).then((saved) => saved && dropDraft(draftOf(typed)))
  })
  return (
    <Wrapper>
      <Field label="Bibliothèques" htmlFor={id}>
        <GrowingText
          id={id}
          rows={1}
          value={text}
          onChange={(e) => {
            change(e.target.value)
            keepDraft(draftOf(e.target.value))
          }}
          onBlur={flush}
        />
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
