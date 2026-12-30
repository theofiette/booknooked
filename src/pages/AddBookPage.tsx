import { useEffect, useId, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import styled from 'styled-components'
import type { AddedBookPageState } from '../app/listReturn'
import { bookPath } from '../app/routes'
import { BookForm } from '../components/BookForm'
import { BookSearchForm } from '../components/BookSearchForm'
import { TextButton } from '../components/Button'
import { Field, Input, Select } from '../components/Field'
import { Icon } from '../components/Icon'
import { PageTitle } from '../components/PageTitle'
import { SearchResultList } from '../components/SearchResultList'
import { addBook, deleteBook, DuplicateBookError } from '../db/books'
import { parseAddBookState, serializeAddBookState } from '../domain/addBookState'
import {
  bookFormToInput,
  bookInputFromSource,
  emptyBookForm,
  parseAuthors,
  type BookFormValues,
} from '../domain/bookForm'
import { findDuplicate } from '../domain/duplicates'
import { dayOf, isDay, isEndPossible, LATE_END } from '../domain/readingDates'
import { isBookStatus, STATUS_LABELS } from '../domain/status'
import { BOOK_STATUSES, type BookStatus } from '../domain/types'
import { useBooks } from '../hooks/useBooks'
import { useOnVisible } from '../hooks/useOnVisible'
import {
  isSearchable,
  loadMoreBooks,
  mergeResults,
  searchBooks,
  type BookSearchQuery,
  type BookSearchResult,
  type SearchPage,
} from '../services/googleBooks'

/** Where the Google Books search stands. */
type SearchState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | {
      kind: 'done'
      results: BookSearchResult[] // every page loaded so far
      lastPage: SearchPage // tells how to load the next page
      loadingMore: boolean
      moreFailed: boolean
    }
  | { kind: 'error' }

// AddBookPage
// Inputs: the last search and the chosen status, read from the address
// (#/ajouter?titre=dune&statut=lu), so « back » restores them.
// Output: the add-a-book page (#/ajouter). First a Google Books search
// (title and/or author) with its results, 20 more each time the user
// scrolls to the bottom (100 at most), and a "Saisie manuelle" link.
// A click on a result saves that book at once, with the status chosen in
// « Ajouter en » (« a_lire » at first; « lu » also asks for the last day of
// this book, optional), and marks it « Ajouté », a link to
// its page, with « Annuler » beside it, so several books can be added in
// a row; manual entry shows the book form, with the typed title and
// author. A book already in the library cannot
// be added again.
// Effects: network (Google Books search); database (reads every book to
// detect duplicates, adds books, deletes one on « Annuler »); navigation
// (address updates, new book's page after a manual entry).
export function AddBookPage() {
  const navigate = useNavigate()
  const books = useBooks()
  const [params, setParams] = useSearchParams()
  // The address is only a copy of the state, read once when the page opens.
  const [initial] = useState(() => parseAddBookState(params))
  const [query, setQuery] = useState<BookSearchQuery>({ title: initial.title, author: initial.author })
  const [typed, setTyped] = useState<BookSearchQuery>(query) // not searched yet
  const [status, setStatus] = useState<BookStatus>(initial.status)
  const [endDate, setEndDate] = useState('') // of the next book added as « lu »
  const statusId = useId()
  const endDateId = useId()
  const possibleEnd = !isDay(endDate) || isEndPossible(status, endDate, dayOf(new Date()))
  const [search, setSearch] = useState<SearchState>({ kind: isSearchable(query) ? 'loading' : 'idle' })
  const [form, setForm] = useState<BookFormValues | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)
  const pending = useRef<AbortController | null>(null)
  // Search results added during this visit, with the id of the new book,
  // and those being saved or whose save failed, by Google Books id.
  const [added, setAdded] = useState<ReadonlyMap<string, string>>(new Map())
  const [adding, setAdding] = useState<ReadonlySet<string>>(new Set())
  const [addFailed, setAddFailed] = useState<ReadonlySet<string>>(new Set())
  const [undoFailed, setUndoFailed] = useState<ReadonlySet<string>>(new Set())

  // loadFirstPage
  // In: a searchable query. Out: nothing.
  // Effects: network; cancels the previous search; updates the results
  // when the answer arrives.
  function loadFirstPage(nextQuery: BookSearchQuery) {
    pending.current?.abort()
    const controller = new AbortController()
    pending.current = controller
    searchBooks(nextQuery, { signal: controller.signal }).then(
      (page) =>
        setSearch({ kind: 'done', results: page.results, lastPage: page, loadingMore: false, moreFailed: false }),
      () => {
        if (!controller.signal.aborted) {
          setSearch({ kind: 'error' })
        }
      },
    )
  }

  // Runs the search found in the address when the page opens, and cancels
  // a running search when it closes.
  useEffect(() => {
    if (isSearchable(initial)) {
      loadFirstPage({ title: initial.title, author: initial.author })
    }
    return () => pending.current?.abort()
  }, [initial])

  // Copies the search and the status into the address, replacing the
  // current history entry instead of adding one per search.
  useEffect(() => {
    setParams(serializeAddBookState({ ...query, status }), { replace: true })
  }, [query, status, setParams])

  // Handed to a book's page, so that its « Retour » finds this search.
  const address = serializeAddBookState({ ...query, status }).toString()
  const bookState: AddedBookPageState = { addSearch: address === '' ? '' : `?${address}` }

  // runSearch
  // In: the query typed by the user. Out: nothing.
  // Effects: network; shows the search as running, then its results.
  function runSearch(nextQuery: BookSearchQuery) {
    setQuery(nextQuery)
    setSearch({ kind: 'loading' })
    loadFirstPage(nextQuery)
  }

  // loadMore
  // In: nothing (uses the current query and last page). Out: nothing.
  // Effects: network; appends the next page to the results.
  async function loadMore() {
    if (search.kind !== 'done' || search.loadingMore || !search.lastPage.hasMore) {
      return
    }
    const current = search
    const controller = new AbortController()
    pending.current = controller
    setSearch({ ...current, loadingMore: true, moreFailed: false })
    try {
      const page = await loadMoreBooks(query, current.lastPage, { signal: controller.signal })
      setSearch({
        kind: 'done',
        results: mergeResults(current.results, page.results),
        lastPage: page,
        loadingMore: false,
        moreFailed: false,
      })
    } catch {
      if (!controller.signal.aborted) {
        setSearch({ ...current, loadingMore: false, moreFailed: true })
      }
    }
  }

  // The empty element under the results: when it scrolls into view, the
  // next page is loaded (stops after a failure until "Réessayer").
  const canLoadMore =
    search.kind === 'done' && search.lastPage.hasMore && !search.loadingMore && !search.moreFailed
  const endOfList = useOnVisible<HTMLDivElement>(() => void loadMore(), canLoadMore)

  // openForm
  // In: the starting values (prefilled or empty). Out: nothing.
  // Effects: shows the form.
  function openForm(values: BookFormValues) {
    setSaveFailed(false)
    setForm(values)
  }

  // addResult
  // In: the search result the user clicked. Out: nothing.
  // Effects: database (adds the book as is, with the chosen status); the result
  // then shows « Ajouté » and the user stays on the search.
  async function addResult(result: BookSearchResult) {
    const id = result.googleBooksId
    setAdding((s) => new Set(s).add(id))
    setAddFailed((s) => without(s, id))
    try {
      const book = await addBook(bookInputFromSource(result, status, endDate))
      setEndDate('') // the next book was not finished the same day
      setAdded((m) => new Map(m).set(id, book.id))
    } catch (error) {
      // A duplicate shows as « Déjà dans la bibliothèque » by itself.
      if (!(error instanceof DuplicateBookError)) {
        console.error('Could not save the book', error)
        setAddFailed((s) => new Set(s).add(id))
      }
    } finally {
      setAdding((s) => without(s, id))
    }
  }

  // undoAdd
  // In: a search result added during this visit. Out: nothing.
  // Effects: database (deletes the book, without confirmation: it was just
  // added, nothing is written in it yet); the result can be added again.
  async function undoAdd(result: BookSearchResult) {
    const id = result.googleBooksId
    const bookId = added.get(id)
    if (bookId === undefined) {
      return
    }
    setUndoFailed((s) => without(s, id))
    try {
      await deleteBook(bookId)
      setAdded((m) => new Map([...m].filter(([key]) => key !== id)))
    } catch (error) {
      console.error('Could not remove the book', error)
      setUndoFailed((s) => new Set(s).add(id))
    }
  }

  // resultStatus
  // In: a search result. Out: the line shown next to it: « Ajout… »,
  // « Ajouté » (a link to the new book) with « Annuler », a link to the
  // book already in the library, an error, or nothing. Effects: none.
  function resultStatus(result: BookSearchResult) {
    const id = result.googleBooksId
    if (adding.has(id)) {
      return 'Ajout…'
    }
    const addedId = added.get(id)
    if (addedId !== undefined) {
      return (
        <AddedStatus>
          {undoFailed.has(id) && <ErrorText role="alert">L’annulation a échoué. Réessayer.</ErrorText>}
          <ExistingLink to={bookPath(addedId)} state={bookState}>
            <Icon name="check" /> Ajouté
          </ExistingLink>
          <TextButton type="button" onClick={() => void undoAdd(result)}>
            Annuler
          </TextButton>
        </AddedStatus>
      )
    }
    const existing = books ? findDuplicate(result, books) : undefined
    if (existing) {
      return (
        <ExistingLink to={bookPath(existing.id)} state={bookState}>
          Déjà dans la bibliothèque
        </ExistingLink>
      )
    }
    if (addFailed.has(id)) {
      return <ErrorText role="alert">L’ajout a échoué. Réessayer.</ErrorText>
    }
    return null
  }

  // save
  // In: valid form values. Out: nothing.
  // Effects: database (adds the book); navigation to its page.
  async function save(values: BookFormValues) {
    setSaving(true)
    setSaveFailed(false)
    try {
      const book = await addBook(bookFormToInput(values))
      navigate(bookPath(book.id), { state: bookState })
    } catch (error) {
      // A duplicate is already shown by the live check; anything else is
      // reported to the user.
      if (!(error instanceof DuplicateBookError)) {
        console.error('Could not save the book', error)
        setSaveFailed(true)
      }
      setSaving(false)
    }
  }

  if (form) {
    const duplicate = books
      ? findDuplicate(
          { googleBooksId: form.googleBooksId, title: form.title, authors: parseAuthors(form.authors) },
          books,
        )
      : undefined
    return (
      <Page>
        <PageTitle>Ajouter un livre</PageTitle>
        <Back>
          <TextButton type="button" onClick={() => setForm(null)}>
            <Icon name="back" /> Retour à la recherche
          </TextButton>
        </Back>
        <BookForm
          values={form}
          onChange={setForm}
          duplicate={duplicate}
          duplicateLinkState={bookState}
          saving={saving || books === undefined}
          onSubmit={(values) => void save(values)}
        />
        {saveFailed && <Message role="alert">L’enregistrement a échoué. Réessayer.</Message>}
      </Page>
    )
  }

  const manualEntry = (
    <TextButton
      type="button"
      onClick={() => openForm({ ...emptyBookForm(), title: typed.title.trim(), authors: typed.author.trim() })}
    >
      Saisie manuelle
    </TextButton>
  )

  // Without results, the message below offers manual entry itself.
  const nothingFound = search.kind === 'error' || (search.kind === 'done' && search.results.length === 0)

  return (
    <Page>
      <PageTitle>Ajouter un livre</PageTitle>
      <BookSearchForm
        query={typed}
        onChange={setTyped}
        searching={search.kind === 'loading'}
        onSearch={runSearch}
      />
      {!nothingFound && <Message>Livre introuvable ? {manualEntry}</Message>}

      {search.kind === 'loading' && <Message role="status">Recherche en cours…</Message>}
      {search.kind === 'error' && (
        <Message role="alert">
          La recherche Google Books n’a pas abouti (pas de réseau ou service indisponible).{' '}
          {manualEntry}
        </Message>
      )}
      {search.kind === 'done' && search.results.length === 0 && (
        <Message role="status">
          Aucun livre trouvé. Essayer avec d’autres mots.{' '}{manualEntry}
        </Message>
      )}
      {search.kind === 'done' && search.results.length > 0 && (
        <>
          {search.lastPage.mode === 'relaxed' && (
            <Message role="status">Aucun résultat exact : voici les livres les plus proches.</Message>
          )}
          <StatusChoice>
            <Field label="Ajouter en" htmlFor={statusId}>
              <Select
                id={statusId}
                value={status}
                onChange={(e) => {
                  if (isBookStatus(e.target.value)) {
                    setStatus(e.target.value)
                  }
                }}
              >
                {BOOK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABELS[s]}
                  </option>
                ))}
              </Select>
            </Field>
            {status === 'lu' && (
              <Field label="Terminé le" htmlFor={endDateId} error={possibleEnd ? undefined : LATE_END}>
                <Input id={endDateId} type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
              </Field>
            )}
          </StatusChoice>
          <SearchResultList
            results={search.results}
            canSelect={(result) =>
              books !== undefined &&
              possibleEnd &&
              !adding.has(result.googleBooksId) &&
              !added.has(result.googleBooksId) &&
              !findDuplicate(result, books)
            }
            renderStatus={resultStatus}
            onSelect={(result) => void addResult(result)}
          />
          <div ref={endOfList} />
          {search.loadingMore && <Message role="status">Chargement…</Message>}
          {search.moreFailed && (
            <Message role="alert">
              Impossible de charger plus de résultats.{' '}
              <TextButton type="button" onClick={() => void loadMore()}>
                Réessayer
              </TextButton>
            </Message>
          )}
        </>
      )}
    </Page>
  )
}

const Page = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.md};
  max-width: ${({ theme }) => theme.layout.contentMaxWidth};

  /* The title's own margin is replaced by the gap above. */
  & > h1 {
    margin-bottom: 0;
  }
`

const Back = styled.div``

const Message = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.text.muted};
`

// As wide as its content, not as the page.
const StatusChoice = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing.md};
  align-self: flex-start;
`

const AddedStatus = styled.span`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.md};
`

const ExistingLink = styled(Link)`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.xs};
  color: ${({ theme }) => theme.text.main};
`

const ErrorText = styled.span`
  color: ${({ theme }) => theme.text.error};
`

/**
 * Copies a set without one value.
 * In: the set and the value. Out: a new set. Effects: none.
 */
function without(set: ReadonlySet<string>, value: string): ReadonlySet<string> {
  const copy = new Set(set)
  copy.delete(value)
  return copy
}
