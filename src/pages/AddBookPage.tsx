import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import styled from 'styled-components'
import { bookPath } from '../app/routes'
import { BookForm } from '../components/BookForm'
import { BookSearchForm } from '../components/BookSearchForm'
import { TextButton } from '../components/Button'
import { Icon } from '../components/Icon'
import { PageTitle } from '../components/PageTitle'
import { SearchResultList } from '../components/SearchResultList'
import { addBook, DuplicateBookError } from '../db/books'
import {
  bookFormToInput,
  bookInputFromSource,
  emptyBookForm,
  parseAuthors,
  type BookFormValues,
} from '../domain/bookForm'
import { findDuplicate } from '../domain/duplicates'
import { useBooks } from '../hooks/useBooks'
import { useOnVisible } from '../hooks/useOnVisible'
import {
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
// Inputs: none.
// Output: the add-a-book page (#/ajouter). First a Google Books search
// (title and/or author) with its results, 20 more each time the user
// scrolls to the bottom (100 at most), and a "Saisie manuelle" link.
// A click on a result saves that book at once (status « voulu ») and
// marks it « Ajouté », so several books can be added in a row; manual
// entry shows the empty book form. A book already in the library cannot
// be added again.
// Effects: network (Google Books search); database (reads every book to
// detect duplicates, adds books); navigation to the new book's page after
// a manual entry.
export function AddBookPage() {
  const navigate = useNavigate()
  const books = useBooks()
  const [query, setQuery] = useState<BookSearchQuery>({ title: '', author: '' })
  const [search, setSearch] = useState<SearchState>({ kind: 'idle' })
  const [form, setForm] = useState<BookFormValues | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)
  const pending = useRef<AbortController | null>(null)
  // Search results added during this visit, and those being saved or
  // whose save failed, by Google Books id.
  const [added, setAdded] = useState<ReadonlySet<string>>(new Set())
  const [adding, setAdding] = useState<ReadonlySet<string>>(new Set())
  const [addFailed, setAddFailed] = useState<ReadonlySet<string>>(new Set())

  // Cancels a running search when the page closes.
  useEffect(() => () => pending.current?.abort(), [])

  // runSearch
  // In: the query typed by the user. Out: nothing.
  // Effects: network; cancels the previous search; updates the results.
  async function runSearch(nextQuery: BookSearchQuery) {
    pending.current?.abort()
    const controller = new AbortController()
    pending.current = controller
    setQuery(nextQuery)
    setSearch({ kind: 'loading' })
    try {
      const page = await searchBooks(nextQuery, { signal: controller.signal })
      setSearch({ kind: 'done', results: page.results, lastPage: page, loadingMore: false, moreFailed: false })
    } catch {
      if (!controller.signal.aborted) {
        setSearch({ kind: 'error' })
      }
    }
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
  // Effects: database (adds the book as is, status « voulu »); the result
  // then shows « Ajouté » and the user stays on the search.
  async function addResult(result: BookSearchResult) {
    const id = result.googleBooksId
    setAdding((s) => new Set(s).add(id))
    setAddFailed((s) => without(s, id))
    try {
      await addBook(bookInputFromSource(result))
      setAdded((s) => new Set(s).add(id))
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

  // resultStatus
  // In: a search result. Out: the line shown next to it: « Ajout… »,
  // « Ajouté », a link to the book already in the library, an error, or
  // nothing. Effects: none.
  function resultStatus(result: BookSearchResult) {
    const id = result.googleBooksId
    if (adding.has(id)) {
      return 'Ajout…'
    }
    if (added.has(id)) {
      return (
        <>
          <Icon name="check" /> Ajouté
        </>
      )
    }
    const existing = books ? findDuplicate(result, books) : undefined
    if (existing) {
      return <ExistingLink to={bookPath(existing.id)}>Déjà dans la bibliothèque</ExistingLink>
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
      navigate(bookPath(book.id))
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
          saving={saving || books === undefined}
          onSubmit={(values) => void save(values)}
        />
        {saveFailed && <Message role="alert">L’enregistrement a échoué. Réessayer.</Message>}
      </Page>
    )
  }

  const manualEntry = (
    <TextButton type="button" onClick={() => openForm(emptyBookForm())}>
      Saisie manuelle
    </TextButton>
  )

  return (
    <Page>
      <PageTitle>Ajouter un livre</PageTitle>
      <BookSearchForm
        initialQuery={query}
        searching={search.kind === 'loading'}
        onSearch={(q) => void runSearch(q)}
      />
      <Message>Livre introuvable ? {manualEntry}</Message>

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
          <SearchResultList
            results={search.results}
            canSelect={(result) =>
              books !== undefined &&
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

const ExistingLink = styled(Link)`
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
