import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import styled from 'styled-components'
import { paths } from '../app/routes'
import { BookFiltersPanel } from '../components/BookFiltersPanel'
import { BookGrid } from '../components/BookGrid'
import { BookPreviewModal } from '../components/BookPreviewModal'
import { ButtonLink, TextButton } from '../components/Button'
import { PageTitle } from '../components/PageTitle'
import { StatusTabs } from '../components/StatusTabs'
import {
  emptyFilters,
  hasActiveFilters,
  libraryLanguages,
  parseBookListState,
  serializeBookListState,
  tabCounts,
  visibleBooks,
  type BookListState,
} from '../domain/bookList'
import { useBooks } from '../hooks/useBooks'
import { useTagCategories, useTags } from '../hooks/useTags'

// BookListPage
// Inputs: the tab, filters and sort order, read from the address
// (#/livres?statut=lu&tri=title…), so « back » restores them.
// Output: the book list page: title and « + Ajouter un livre », status
// tabs with their counts, filters (tags, author, language, minimum
// rating) and sort, then the grid of matching books. A click on a book
// opens its preview over the page.
// Effects: database (live reads of books and tags; the preview saves
// status and favorite); navigation (address updates, book page, add page).
export function BookListPage() {
  const books = useBooks()
  const tags = useTags()
  const categories = useTagCategories()
  const [params, setParams] = useSearchParams()
  const [openBookId, setOpenBookId] = useState<string | null>(null)
  // The page state lives here; the address is only a copy of it, read once
  // when the page opens (e.g. after « back »).
  const [state, setState] = useState<BookListState>(() => parseBookListState(params))

  // Copies the state into the address, replacing the current history
  // entry instead of adding one per keystroke.
  useEffect(() => {
    setParams(serializeBookListState(state), { replace: true })
  }, [state, setParams])

  // update
  // In: a function that builds the new state from the latest one (so two
  // quick changes never overwrite each other). Out: nothing.
  // Effects: re-renders the page; the address follows (effect above).
  function update(change: (current: BookListState) => BookListState) {
    setState(change)
  }

  const header = (
    <Header>
      <PageTitle>Liste des livres</PageTitle>
      <ButtonLink to={paths.addBook}>+ Ajouter un livre</ButtonLink>
    </Header>
  )

  if (!books || !tags || !categories) {
    return (
      <Page>
        {header}
        <Message role="status">Chargement…</Message>
      </Page>
    )
  }

  if (books.length === 0) {
    return (
      <Page>
        {header}
        <Message>Ta bibliothèque est vide pour l’instant. Ajoute ton premier livre !</Message>
      </Page>
    )
  }

  const shown = visibleBooks(books, state)
  const openBook = books.find((b) => b.id === openBookId)

  return (
    <Page>
      {header}
      <StatusTabs
        current={state.tab}
        counts={tabCounts(books, state.filters)}
        onChange={(tab) => update((s) => ({ ...s, tab }))}
      />
      <BookFiltersPanel
        filters={state.filters}
        sort={state.sort}
        languages={libraryLanguages(books)}
        tags={tags}
        categories={categories}
        onFiltersChange={(filters) => update((s) => ({ ...s, filters }))}
        onSortChange={(sort) => update((s) => ({ ...s, sort }))}
      />

      {shown.length > 0 ? (
        <BookGrid books={shown} onSelect={(book) => setOpenBookId(book.id)} />
      ) : hasActiveFilters(state.filters) ? (
        <Message role="status">
          Aucun livre ne correspond à ces filtres.{' '}
          <TextButton type="button" onClick={() => update((s) => ({ ...s, filters: emptyFilters() }))}>
            Effacer les filtres
          </TextButton>
        </Message>
      ) : (
        <Message role="status">Aucun livre dans cet onglet.</Message>
      )}

      {openBook && (
        <BookPreviewModal
          book={openBook}
          tags={tags}
          categories={categories}
          onClose={() => setOpenBookId(null)}
        />
      )}
    </Page>
  )
}

const Page = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.lg};

  /* The title's own margin is replaced by the gap above. */
  & h1 {
    margin-bottom: 0;
  }
`

const Header = styled.header`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing.md};
`

const Message = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.colors.textMuted};
`
