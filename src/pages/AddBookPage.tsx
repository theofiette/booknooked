import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import styled from 'styled-components'
import { bookPath } from '../app/routes'
import { BookForm } from '../components/BookForm'
import { BookSearchForm } from '../components/BookSearchForm'
import { TextButton } from '../components/Button'
import { PageTitle } from '../components/PageTitle'
import { SearchResultList } from '../components/SearchResultList'
import { addBook, DuplicateBookError } from '../db/books'
import {
  bookFormFromSource,
  bookFormToInput,
  emptyBookForm,
  parseAuthors,
  type BookFormValues,
} from '../domain/bookForm'
import { findDuplicate } from '../domain/duplicates'
import { useBooks } from '../hooks/useBooks'
import { searchBooks, type BookSearchQuery, type BookSearchResult } from '../services/googleBooks'

/** Where the Google Books search stands. */
type SearchState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'done'; results: BookSearchResult[] }
  | { kind: 'error' }

// AddBookPage
// Inputs: none.
// Output: the add-a-book page (#/ajouter). First a Google Books search
// (title and/or author) with its results and a "Saisie manuelle" link;
// choosing a result, or manual entry, shows the book form. A book already
// in the library cannot be saved.
// Effects: network (Google Books search); database (reads every book to
// detect duplicates, adds the new book); navigation to the new book's page
// once it is saved.
export function AddBookPage() {
  const navigate = useNavigate()
  const books = useBooks()
  const [query, setQuery] = useState<BookSearchQuery>({ title: '', author: '' })
  const [search, setSearch] = useState<SearchState>({ kind: 'idle' })
  const [form, setForm] = useState<BookFormValues | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)
  const pending = useRef<AbortController | null>(null)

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
      const results = await searchBooks(nextQuery, { signal: controller.signal })
      setSearch({ kind: 'done', results })
    } catch {
      if (!controller.signal.aborted) {
        setSearch({ kind: 'error' })
      }
    }
  }

  // openForm
  // In: the starting values (prefilled or empty). Out: nothing.
  // Effects: shows the form.
  function openForm(values: BookFormValues) {
    setSaveFailed(false)
    setForm(values)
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
            ← Retour à la recherche
          </TextButton>
        </Back>
        <BookForm
          values={form}
          onChange={setForm}
          duplicate={duplicate}
          saving={saving || books === undefined}
          onSubmit={(values) => void save(values)}
        />
        {saveFailed && <Message role="alert">L’enregistrement a échoué. Réessaie.</Message>}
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
          Aucun livre trouvé. Essaie d’autres mots.{' '}{manualEntry}
        </Message>
      )}
      {search.kind === 'done' && search.results.length > 0 && (
        <SearchResultList
          results={search.results}
          onSelect={(result) => openForm(bookFormFromSource(result))}
        />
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
  color: ${({ theme }) => theme.colors.textMuted};
`
