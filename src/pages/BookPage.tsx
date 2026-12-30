import { useId, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import styled from 'styled-components'
import { listReturn } from '../app/listReturn'
import { BookcaseButton } from '../components/BookcaseButton'
import { BookCover } from '../components/BookCover'
import { BookSaga } from '../components/BookSaga'
import { BookForm } from '../components/BookForm'
import { TextButton } from '../components/Button'
import { ClampedText } from '../components/ClampedText'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Field, Select } from '../components/Field'
import { Icon } from '../components/Icon'
import { IconButton } from '../components/IconButton'
import { LibrariesField } from '../components/LibrariesField'
import { Notebook } from '../components/Notebook'
import { PageTitle } from '../components/PageTitle'
import { PlanField } from '../components/PlanField'
import { ReadingDateFields } from '../components/ReadingDateFields'
import { ReadingSheetEditor } from '../components/ReadingSheetEditor'
import { StarRating } from '../components/StarRating'
import { StatusActions } from '../components/StatusActions'
import { deleteBook, DuplicateBookError, updateBook } from '../db/books'
import { refuseSaga, setBookSaga } from '../db/sagas'
import { publicationDate, type BookChanges } from '../domain/book'
import { bookFormFromBook, bookFormToChanges, parseAuthors, type BookFormValues } from '../domain/bookForm'
import { findDuplicate } from '../domain/duplicates'
import { capitalizedLanguage, languageKey } from '../domain/languages'
import { canRate, isBookStatus, STATUS_LABELS } from '../domain/status'
import { BOOK_STATUSES, type Book, type BookStatus } from '../domain/types'
import { useBook } from '../hooks/useBook'
import { useBooks } from '../hooks/useBooks'
import { useSagas } from '../hooks/useSagas'
import { useTagCategories, useTags } from '../hooks/useTags'
import { capsLabel, serifTitle } from '../theme/mixins'

// BookPage
// Inputs: the book id, read from the address (#/livres/:id).
// Output: the book page: « Retour »; in a column on the left,
// the cover, title and authors, its saga on a small bookmark, status with its quick changes, a button
// that takes a book read out of the bookcase of the home page or puts it back, month
// planned for a book to read, libraries that have it and a link to the
// catalog of Paris before it is started, reading dates once it is started, then
// half-star rating for a book read
// (« lu ») only; the book's information (pages, language, publication
// date, publisher's summary when there is one), which only becomes
// editable after a click on the pencil (the form then takes the place of
// both columns); on the right, its reading sheet
// (with the tags) in a notebook, stamped « LU » when the book is read;
// and « Supprimer ce livre ». A message replaces the page while the book is read, and when it does not exist.
// Effects: database (live read of the book, the library and the tags;
// every change is saved at once); navigation to the list, as it was left,
// or to the add-a-book page or the Sagas view when the book was opened from it, from
// « Retour » and after a delete.
export function BookPage() {
  const { id = '' } = useParams()
  const lookup = useBook(id)
  const back = listReturn(useLocation().state)
  const tags = useTags()
  const categories = useTagCategories()

  if (lookup.kind === 'loading' || tags === undefined || categories === undefined) {
    return <Message role="status">Chargement…</Message>
  }
  if (lookup.kind === 'missing') {
    return (
      <>
        <PageTitle>Livre introuvable</PageTitle>
        <p>
          Ce livre n’est pas (ou plus) dans la bibliothèque. <Link {...back}>Retour</Link>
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
  const back = listReturn(useLocation().state)
  const books = useBooks()
  const sagas = useSagas()
  const statusId = useId()
  const titleId = useId()
  const descriptionId = useId()
  const [form, setForm] = useState<BookFormValues | null>(null)
  // True once the status has just been set to « lu » here: plays the stamp.
  const [justRead, setJustRead] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  // track
  // In: a change of the database, already started. Out: a promise of true once
  // it is saved, false if it failed.
  // Effects: shows an error message if it fails.
  async function track(change: Promise<unknown>): Promise<boolean> {
    setError(null)
    try {
      await change
      return true
    } catch (failure) {
      console.error('Could not update the book', failure)
      setError('La modification a échoué. Réessayer.')
      return false
    }
  }

  // save
  // In: the fields to change. Out: nothing.
  // Effects: database; shows an error message if the save fails.
  async function save(changes: BookChanges) {
    await track(updateBook(book.id, changes))
  }

  // changeStatus
  // In: the new status. Out: nothing.
  // Effects: database; plays the stamp when the book has just been read.
  function changeStatus(status: BookStatus) {
    setJustRead(status === 'lu')
    void save({ status })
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
      void navigate(back.to, { state: back.state })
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

  const language = languageKey(book.language)
  const details: [string, string | undefined][] = [
    ['Pages', book.pageCount === undefined ? undefined : String(book.pageCount)],
    ['Langue', language && capitalizedLanguage(language)],
    ['Date de publication', book.publishedDate && publicationDate(book.publishedDate)],
  ]
  const shownDetails = details.filter((d): d is [string, string] => d[1] !== undefined)

  return (
    <Page>
      <div>
        <BackLink {...back}>
          <Icon name="back" /> Retour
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

      {!form && (
        <Columns>
          <Aside>
            <BookCover url={book.coverUrl} title={book.title} size="modal" />
            <TitleRow>
              <Title id={titleId}>{book.title}</Title>
              <IconButton
                type="button"
                aria-label="Modifier les informations du livre"
                title="Modifier les informations"
                onClick={() => {
                  // The notebook comes back after the form: no stamp again.
                  setJustRead(false)
                  setForm(bookFormFromBook(book))
                }}
              >
                <Icon name="edit" />
              </IconButton>
            </TitleRow>
            <Authors>{book.authors.join(', ') || 'Auteur inconnu'}</Authors>
            {sagas && (
              <BookSaga
                book={book}
                sagas={sagas}
                onSave={(name, volume) => track(setBookSaga(book.id, name, volume))}
                onRefuse={() => void track(refuseSaga(book.id))}
              />
            )}
            <Field label="Statut" htmlFor={statusId}>
              <Select
                id={statusId}
                value={book.status}
                onChange={(e) => {
                  if (isBookStatus(e.target.value)) {
                    changeStatus(e.target.value)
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
            <StatusActions book={book} checkbox={book.status === 'a_lire'} onStatus={changeStatus} />
            {books && <BookcaseButton book={book} books={books} onSave={track} />}
            {book.status === 'a_lire' && (
              <PlanField book={book} books={books ?? []} onSave={(plannedFor) => void save({ plannedFor })} />
            )}
            <ReadingDateFields book={book} onSave={(changes) => void save(changes)} />
            <LibrariesField book={book} onSave={(libraries) => track(updateBook(book.id, { libraries }))} />
            {canRate(book.status) && (
              <div>
                <FieldName aria-hidden="true">Note</FieldName>
                <StarRating rating={book.rating} onChange={(rating) => void save({ rating })} />
              </div>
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
                <ClampedText>{book.description}</ClampedText>
              </section>
            )}
          </Aside>

          <Notebook read={book.status === 'lu'} justRead={justRead}>
            <ReadingSheetEditor book={book} tags={tags} categories={categories} onError={setError} />
          </Notebook>
        </Columns>
      )}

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

  @media ${({ theme }) => theme.narrow.window} {
    gap: ${({ theme }) => theme.narrow.columnsGap};
  }
`

const Aside = styled.div`
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  gap: ${({ theme }) => theme.spacing.md};
  width: ${({ theme }) => theme.layout.sheetAsideWidth};

  @media ${({ theme }) => theme.narrow.window} {
    width: ${({ theme }) => theme.narrow.sheetAsideWidth};
  }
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

const Message = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.text.muted};
`

const ErrorText = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.text.error};
`

const Danger = styled.div`
  padding-top: ${({ theme }) => theme.spacing.md};
  border-top: 1px solid ${({ theme }) => theme.line.soft};
`
