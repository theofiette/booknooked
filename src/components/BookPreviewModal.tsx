import { useEffect, useId, useRef, useState } from 'react'
import styled from 'styled-components'
import { dialogWindow, serifTitle } from '../theme/mixins'
import { bookPath } from '../app/routes'
import { updateBook } from '../db/books'
import type { BookChanges } from '../domain/book'
import { formatRating } from '../domain/bookList'
import { canRateAndFavorite, isBookStatus, STATUS_LABELS } from '../domain/status'
import { tagAppearance } from '../domain/tagAppearance'
import { BOOK_STATUSES, type Book, type Tag, type TagCategory } from '../domain/types'
import { BookCover } from './BookCover'
import { Button, ButtonLink, TextButton } from './Button'
import { Field, Select } from './Field'
import { Icon } from './Icon'
import { ReadingDateFields } from './ReadingDateFields'
import { TagChip } from './TagChip'

// BookPreviewModal
// Inputs: book, the book to show (kept up to date by the caller's live
// query); tags and categories, to show the book's tags; onClose, called
// when the user closes the preview (« Fermer », Échap, or a click outside).
// Output: a modal window over the current page (no address of its own)
// with the cover, title, authors, status, rating, tags and publisher's
// summary (rating and favorite only for a book read, « lu »); the status,
// the reading dates and the favorite can be changed here. « Commencer »
// (à lire) and « Terminer » (en cours) date the reading today, and « Ouvrir
// la fiche » leads to the book page.
// Effects: database (saves each change); navigation to the
// book page.
export function BookPreviewModal({
  book,
  tags,
  categories,
  onClose,
}: {
  book: Book
  tags: readonly Tag[]
  categories: readonly TagCategory[]
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const statusId = useId()
  const titleId = useId()
  const [saveFailed, setSaveFailed] = useState(false)

  // Opens the native <dialog> as a modal when the component appears: the
  // browser then keeps the focus inside it and closes it on Échap. No
  // cleanup: removing the element from the page ends the modal, whereas
  // calling close() would fire onClose again.
  useEffect(() => {
    const element = dialog.current
    if (element && !element.open) {
      element.showModal()
    }
  }, [])

  // save
  // In: the fields to change. Out: nothing.
  // Effects: database; shows an error message if the save fails.
  async function save(changes: BookChanges) {
    setSaveFailed(false)
    try {
      await updateBook(book.id, changes)
    } catch (error) {
      console.error('Could not update the book', error)
      setSaveFailed(true)
    }
  }

  const bookTags = book.tagIds
    .map((id) => tags.find((t) => t.id === id))
    .filter((t): t is Tag => t !== undefined)

  return (
    <Dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      // A click on the backdrop lands on the <dialog> itself.
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose()
        }
      }}
    >
      <Content>
        <Top>
          <BookCover url={book.coverUrl} title={book.title} size="modal" />
          <Info>
            <Title id={titleId}>{book.title}</Title>
            <Muted>{book.authors.join(', ') || 'Auteur inconnu'}</Muted>
            <Field label="Statut" htmlFor={statusId}>
              <Select
                id={statusId}
                value={book.status}
                onChange={(e) => {
                  if (isBookStatus(e.target.value)) {
                    void save({ status: e.target.value })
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
            <ReadingDateFields book={book} onSave={(changes) => void save(changes)} />
            {canRateAndFavorite(book.status) && (
              <>
                <Muted>{book.rating === undefined ? 'Pas encore noté' : `Note : ${formatRating(book.rating)} / 5`}</Muted>
                <div>
                  <TextButton type="button" aria-pressed={book.favorite} onClick={() => void save({ favorite: !book.favorite })}>
                    <Icon name="heart" filled={book.favorite} /> {book.favorite ? 'Dans les favoris' : 'Ajouter aux favoris'}
                  </TextButton>
                </div>
              </>
            )}
          </Info>
        </Top>

        {bookTags.length > 0 && (
          <Chips>
            {bookTags.map((tag) => (
              <TagChip key={tag.id} name={tag.name} appearance={tagAppearance(tag, categories)} />
            ))}
          </Chips>
        )}

        {book.description ? <Summary>{book.description}</Summary> : <Muted>Pas de résumé.</Muted>}

        {saveFailed && <ErrorText role="alert">La modification a échoué. Réessayer.</ErrorText>}

        <Actions>
          <TextButton type="button" onClick={onClose}>
            Fermer
          </TextButton>
          {book.status === 'a_lire' && (
            <Button type="button" onClick={() => void save({ status: 'en_cours' })}>
              Commencer
            </Button>
          )}
          {book.status === 'en_cours' && (
            <Button type="button" onClick={() => void save({ status: 'lu' })}>
              Terminer
            </Button>
          )}
          <ButtonLink to={bookPath(book.id)}>Ouvrir la fiche</ButtonLink>
        </Actions>
      </Content>
    </Dialog>
  )
}

const Dialog = styled.dialog`
  ${dialogWindow}
  max-width: ${({ theme }) => theme.layout.modalMaxWidth};
`

const Content = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.md};
  padding: ${({ theme }) => theme.spacing.lg};
`

const Top = styled.div`
  display: flex;
  align-items: flex-start;
  gap: ${({ theme }) => theme.spacing.lg};
`

const Info = styled.div`
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.sm};
`

const Title = styled.h2`
  margin: 0;
  ${serifTitle}
  overflow-wrap: anywhere;
  font-size: ${({ theme }) => theme.fontSizes.bookTitle};
`

const Muted = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.text.muted};
`

const Chips = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing.sm};
`

// The publisher's summary keeps its line breaks.
const Summary = styled.p`
  margin: 0;
  white-space: pre-line;
`

const ErrorText = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.text.error};
`

const Actions = styled.div`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: ${({ theme }) => theme.spacing.md};
`
