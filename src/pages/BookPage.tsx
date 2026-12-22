import { useId, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import styled from 'styled-components'
import { paths } from '../app/routes'
import { BookCover } from '../components/BookCover'
import { BookForm } from '../components/BookForm'
import { TextButton } from '../components/Button'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Field, Select } from '../components/Field'
import { Icon } from '../components/Icon'
import { IconButton } from '../components/IconButton'
import { Notebook } from '../components/Notebook'
import { PageTitle } from '../components/PageTitle'
import { ReadingDateFields } from '../components/ReadingDateFields'
import { ReadingSheetEditor } from '../components/ReadingSheetEditor'
import { StarRating } from '../components/StarRating'
import { deleteBook, DuplicateBookError, updateBook } from '../db/books'
import type { BookChanges } from '../domain/book'
import { bookFormFromBook, bookFormToChanges, parseAuthors, type BookFormValues } from '../domain/bookForm'
import { findDuplicate } from '../domain/duplicates'
import { canRateAndFavorite, isBookStatus, STATUS_LABELS } from '../domain/status'
import { BOOK_STATUSES, type Book } from '../domain/types'
import { useBook } from '../hooks/useBook'
import { useBooks } from '../hooks/useBooks'
import { useTagCategories, useTags } from '../hooks/useTags'
import { capsLabel, serifTitle } from '../theme/mixins'

// BookPage
// Inputs: the book id, read from the address (#/livres/:id).
// Output: the book page: « Retour aux livres »; in a column on the left,
// the cover, title and authors, status, reading dates (planned or real), then favorite and half-star rating for a book read
// (« lu ») only; the book's information (pages, language, publication
// date, publisher's summary when there is one), which only becomes
// editable after a click on the pencil; on the right, its reading sheet
// (with the tags) in a notebook, stamped « LU » when the book is read;
// and « Supprimer ce livre ». A message replaces the page when the book does not exist.
// Effects: database (live read of the book, the library and the tags;
// every change is saved at once); navigation to the list after a delete.
export function BookPage() {
  const { id = '' } = useParams()
  const lookup = useBook(id)
  const tags = useTags()
  const categories = useTagCategories()

  if (lookup.kind === 'loading' || tags === undefined || categories === undefined) {
    return null
  }
  if (lookup.kind === 'missing') {
    return (
      <>
        <PageTitle>Livre introuvable</PageTitle>
        <p>
          Ce livre n’est pas (ou plus) dans la bibliothèque. <Link to={paths.books}>Retour aux livres</Link>
        </p>
      </>
    )
  }
  // The key resets every local state (form, drafts) when another book opens.
  return <BookDetails key={lookup.book.id} book={lookup.book} tags={tags} categories={categories} />
}

// BookDetails
// Inputs: book, the book shown (kept up to date by the live query); tags
// and categories, every tag and category.
// Output: the content of the book page (see BookPage).
// Effects: database (saves every change); navigation after a delete.
function BookDetails({
  book,
  tags,
  categories,
}: {
  book: Book
  tags: NonNullable<ReturnType<typeof useTags>>
  categories: NonNullable<ReturnType<typeof useTagCategories>>
}) {
  const navigate = useNavigate()
  const books = useBooks()
  const statusId = useId()
  const titleId = useId()
  const descriptionId = useId()
  const [form, setForm] = useState<BookFormValues | null>(null)
  // True once the status has just been set to « lu » here: plays the stamp.
  const [justRead, setJustRead] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  // save
  // In: the fields to change. Out: nothing.
  // Effects: database; shows an error message if the save fails.
  async function save(changes: BookChanges) {
    setError(null)
    try {
      await updateBook(book.id, changes)
    } catch (failure) {
      console.error('Could not update the book', failure)
      setError('La modification a échoué. Réessayer.')
    }
  }

  // saveForm
  // In: the valid form values. Out: nothing.
  // Effects: database; closes the form once saved.
  async function saveForm(values: BookFormValues) {
    setSaving(true)
    setError(null)
    try {
      await updateBook(book.id, bookFormToChanges(values))
      setForm(null)
    } catch (failure) {
      if (!(failure instanceof DuplicateBookError)) {
        console.error('Could not update the book', failure)
      }
      setError(
        failure instanceof DuplicateBookError
          ? 'Un autre livre de la bibliothèque a déjà ce titre et cet auteur.'
          : 'La modification a échoué. Réessayer.',
      )
    } finally {
      setSaving(false)
    }
  }

  // removeBook
  // In: nothing. Out: nothing.
  // Effects: database (deletes the book); navigation to the book list.
  async function removeBook() {
    setConfirmDelete(false)
    try {
      await deleteBook(book.id)
      void navigate(paths.books)
    } catch (failure) {
      console.error('Could not delete the book', failure)
      setError('La suppression a échoué. Réessayer.')
    }
  }

  const duplicate =
    form && books
      ? findDuplicate(
          { title: form.title, authors: parseAuthors(form.authors) },
          books.filter((b) => b.id !== book.id),
        )
      : undefined

  const details: [string, string | undefined][] = [
    ['Pages', book.pageCount === undefined ? undefined : String(book.pageCount)],
    ['Langue', book.language],
    ['Date de publication', book.publishedDate],
  ]
  const shownDetails = details.filter((d): d is [string, string] => d[1] !== undefined)

  return (
    <Page>
      <div>
        <BackLink to={paths.books}>
          <Icon name="back" /> Retour aux livres
        </BackLink>
      </div>
      {form ? (
        <Section aria-label="Modifier les informations">
          <PageTitle>Modifier les informations</PageTitle>
          <BookForm
            mode="edit"
            values={form}
            onChange={setForm}
            duplicate={duplicate}
            saving={saving}
            onSubmit={(values) => void saveForm(values)}
            onCancel={() => {
              setForm(null)
              setError(null)
            }}
          />
        </Section>
      ) : null}

      {error && <ErrorText role="alert">{error}</ErrorText>}

      <Columns>
        {!form && (
          <Aside>
            <BookCover url={book.coverUrl} title={book.title} size="modal" />
            <TitleRow>
              <Title id={titleId}>{book.title}</Title>
              <IconButton
                type="button"
                aria-label="Modifier les informations du livre"
                title="Modifier les informations"
                onClick={() => setForm(bookFormFromBook(book))}
              >
                <Icon name="edit" />
              </IconButton>
            </TitleRow>
            <Authors>{book.authors.join(', ') || 'Auteur inconnu'}</Authors>
            <Field label="Statut" htmlFor={statusId}>
              <Select
                id={statusId}
                value={book.status}
                onChange={(e) => {
                  if (isBookStatus(e.target.value)) {
                    setJustRead(e.target.value === 'lu')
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
                <div>
                  <FieldName aria-hidden="true">Note</FieldName>
                  <StarRating rating={book.rating} onChange={(rating) => void save({ rating })} />
                </div>
                <div>
                  <TextButton
                    type="button"
                    aria-pressed={book.favorite}
                    onClick={() => void save({ favorite: !book.favorite })}
                  >
                    <Icon name="heart" filled={book.favorite} />{' '}
                    {book.favorite ? 'Dans les favoris' : 'Ajouter aux favoris'}
                  </TextButton>
                </div>
              </>
            )}
            {shownDetails.length > 0 && (
              <Details>
                {shownDetails.map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </Details>
            )}
            {book.description && (
              <section aria-labelledby={descriptionId}>
                <FieldName as="h2" id={descriptionId}>
                  Résumé de l’éditeur
                </FieldName>
                <Summary>{book.description}</Summary>
              </section>
            )}
          </Aside>
        )}

        <Notebook read={book.status === 'lu'} justRead={justRead}>
          <ReadingSheetEditor book={book} tags={tags} categories={categories} onError={setError} />
        </Notebook>
      </Columns>

      <Danger>
        <TextButton type="button" onClick={() => setConfirmDelete(true)}>
          Supprimer ce livre
        </TextButton>
      </Danger>

      {confirmDelete && (
        <ConfirmDialog
          message={`Supprimer « ${book.title} » et sa fiche de lecture ? C’est définitif.`}
          choices={[{ label: 'Supprimer', onChoose: () => void removeBook() }]}
          onCancel={() => setConfirmDelete(false)}
        />
      )}
    </Page>
  )
}

const Page = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.lg};
`

const BackLink = styled(Link)`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.xs};
`

const Columns = styled.div`
  display: flex;
  align-items: flex-start;
  gap: ${({ theme }) => theme.spacing.xl};
`

const Aside = styled.div`
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  gap: ${({ theme }) => theme.spacing.md};
  width: ${({ theme }) => theme.layout.sheetAsideWidth};
`

const TitleRow = styled.div`
  display: flex;
  align-items: flex-start;
  gap: ${({ theme }) => theme.spacing.xs};
`

const Title = styled.h1`
  ${serifTitle}
  margin: 0;
  min-width: 0;
  overflow-wrap: anywhere;
  font-size: ${({ theme }) => theme.fontSizes.bookTitle};
`

const Authors = styled.p`
  margin: 0;
`

const FieldName = styled.p`
  ${capsLabel}
  margin: 0 0 ${({ theme }) => theme.spacing.xs};
`

const Details = styled.dl`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: ${({ theme }) => theme.spacing.md} ${({ theme }) => theme.spacing.sm};
  margin: 0;

  dt {
    ${capsLabel}
  }

  dd {
    margin: 0;
  }
`

const Section = styled.section`
  max-width: ${({ theme }) => theme.layout.contentMaxWidth};
`

// The publisher's summary keeps its line breaks.
const Summary = styled.p`
  margin: 0;
  overflow-wrap: anywhere;
  font-size: ${({ theme }) => theme.fontSizes.small};
  white-space: pre-line;
`

const ErrorText = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.text.error};
`

const Danger = styled.div`
  padding-top: ${({ theme }) => theme.spacing.md};
  border-top: 1px solid ${({ theme }) => theme.line.soft};
`
