import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import styled from 'styled-components'
import { parseListPlace, type BookPageState, type ListPlace } from '../app/listReturn'
import { bookPath, paths } from '../app/routes'
import { BookFiltersPanel } from '../components/BookFiltersPanel'
import { BookGrid } from '../components/BookGrid'
import { PageTitle } from '../components/PageTitle'
import { RandomQuote } from '../components/RandomQuote'
import { StatusTabs } from '../components/StatusTabs'
import {
  changeTab,
  hasActiveFilters,
  parseBookListState,
  serializeBookListState,
  sortsOf,
  tabCounts,
  visibleBooks,
  type BookListState,
} from '../domain/bookList'
import { dayOf } from '../domain/readingDates'
import { useBooks } from '../hooks/useBooks'
import { useTagCategories, useTags } from '../hooks/useTags'
import type { Book } from '../domain/types'

// BookListPage
// Inputs: the tab, filters and sort order, read from the address
// (#/livres?statut=lu&tri=title…), so « back » restores them; how far the
// list was scrolled, read from the router's state.
// Output: the book list page: title, status
// tabs with their counts, search, sort and tag filter, then the grid of
// matching books, with their stars when sorted by rating. A click on a
// book opens its page. A saved quote picked at
// random is beside the title.
// Effects: database (live reads of books and tags); navigation (address
// updates, book page); scrolls the page when coming back.
export function BookListPage() {
  const books = useBooks()
  const tags = useTags()
  const categories = useTagCategories()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const location = useLocation()
  // Where the list was left, when the user comes back from a book's page;
  // read once, when the page opens.
  const [place] = useState(() => parseListPlace(location.state))
  const [tagsOpen, setTagsOpen] = useState(place?.tagsOpen ?? false)
  const pageRef = useRef<HTMLDivElement>(null)
  const restored = useRef(false)
  const loaded = books !== undefined && tags !== undefined && categories !== undefined
  // The page state lives here; the address is only a copy of it, read once
  // when the page opens (e.g. after « back »).
  const [state, setState] = useState<BookListState>(() => parseBookListState(params))

  // Copies the state into the address, replacing the current history
  // entry instead of adding one per keystroke. The entry keeps its place.
  useEffect(() => {
    setParams(serializeBookListState(state), { replace: true, state: place })
  }, [state, setParams, place])

  // Scrolls to where the list was, or to the top when it opens anew: once,
  // as soon as the books are there and before the screen is painted. The
  // window (<main>), shared by every page, scrolls, not the page itself.
  useLayoutEffect(() => {
    if (!loaded || restored.current) {
      return
    }
    restored.current = true
    const scroller = pageRef.current?.closest('main')
    if (scroller) {
      scroller.scrollTop = place?.scroll ?? 0
    }
  }, [loaded, place])

  // update
  // In: a function that builds the new state from the latest one (so two
  // quick changes never overwrite each other). Out: nothing.
  // Effects: re-renders the page; the address follows (effect above).
  function update(change: (current: BookListState) => BookListState) {
    setState(change)
  }

  // openBook
  // In: the book the user clicked. Out: nothing.
  // Effects: navigation. Notes the place of the list on its own history
  // entry (for the browser's « back »), then opens the book's page, with
  // the same note (for « Retour »).
  function openBook(book: Book) {
    const left: ListPlace = { scroll: pageRef.current?.closest('main')?.scrollTop ?? 0, tagsOpen }
    const query = serializeBookListState(state).toString()
    const listSearch = query === '' ? '' : `?${query}`
    const bookState: BookPageState = { listSearch, place: left }
    void navigate(paths.books + listSearch, { replace: true, state: left })
    void navigate(bookPath(book.id), { state: bookState })
  }

  const header = <PageTitle initials="every-word">Mes livres</PageTitle>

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
        <Message>La bibliothèque est vide pour l’instant.</Message>
      </Page>
    )
  }

  const shown = visibleBooks(books, state, dayOf(new Date()).slice(0, 7))

  return (
    <Page ref={pageRef}>
      <Top>
        {header}
        <RandomQuote books={books} />
      </Top>
      <StatusTabs
        current={state.tab}
        counts={tabCounts(books, state.filters)}
        onChange={(tab) => update((s) => changeTab(s, tab))}
      />
      <BookFiltersPanel
        filters={state.filters}
        sort={state.sort}
        sorts={sortsOf(state.tab)}
        tags={tags}
        categories={categories}
        tagsOpen={tagsOpen}
        onTagsOpenChange={setTagsOpen}
        onFiltersChange={(filters) => update((s) => ({ ...s, filters }))}
        onSortChange={(sort) => update((s) => ({ ...s, sort }))}
      />

      {shown.length > 0 ? (
        <BookGrid
          books={shown}
          showRating={state.sort === 'rating'}
          tags={tags}
          categories={categories}
          onSelect={openBook}
        />
      ) : hasActiveFilters(state.filters) ? (
        <Message role="status">Aucun livre ne correspond à ces filtres.</Message>
      ) : (
        <Message role="status">Aucun livre dans cet onglet.</Message>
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

const Top = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing.lg};
`

const Message = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.text.muted};
`
