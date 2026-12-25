import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import styled from 'styled-components'
import { parseListPlace, type BookPageState, type ListPlace } from '../app/listReturn'
import { bookPath, paths, SAGAS_VIEW, VIEW_PARAM } from '../app/routes'
import { BookFiltersPanel } from '../components/BookFiltersPanel'
import { BookGrid } from '../components/BookGrid'
import { RandomQuote } from '../components/RandomQuote'
import { SagaList } from '../components/SagaList'
import { StatusTabs } from '../components/StatusTabs'
import { ViewTitle } from '../components/ViewTitle'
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
import { serializeAddBookState } from '../domain/addBookState'
import { isExportDue, lastExportText } from '../domain/backupMessages'
import { DEFAULT_STATUS } from '../domain/book'
import { dayOf } from '../domain/readingDates'
import { useBooks } from '../hooks/useBooks'
import { useTagCategories, useTags } from '../hooks/useTags'
import type { Book } from '../domain/types'
import { loadLastExport } from '../services/lastExport'

/** The two views of the page. */
type View = 'books' | 'sagas'

const VIEWS: readonly { view: View; label: string }[] = [
  { view: 'books', label: 'Livres' },
  { view: 'sagas', label: 'Sagas' },
]

// BookListPage
// Inputs: the view, read from the address (#/livres?vue=sagas); absent = the
// books.
// Output: the book list page, in two views chosen beside its title: « Livres »
// (see BookList) and « Sagas » (see SagaList).
// Effects: navigation (address updates); those of each view.
export function BookListPage() {
  const [params, setParams] = useSearchParams()
  const view: View = params.get(VIEW_PARAM) === SAGAS_VIEW ? 'sagas' : 'books'

  // showView
  // In: the view chosen. Out: nothing. Effects: writes it in the address, in
  // place of the last one: « back » does not go through the views. The tab
  // and the filters of the books stay there, for the way back.
  function showView(next: View) {
    setParams(
      (current) => {
        const changed = new URLSearchParams(current)
        changed.delete(VIEW_PARAM)
        if (next === 'sagas') {
          changed.set(VIEW_PARAM, SAGAS_VIEW)
        }
        return changed
      },
      { replace: true },
    )
  }

  const title = (
    <Title initials="every-word" views={VIEWS} current={view} onChange={showView}>
      Mes livres
    </Title>
  )
  return view === 'sagas' ? <SagaList title={title} /> : <BookList title={title} />
}

// BookList
// Inputs: title, the title of the page, shown at the top; the tab, filters and sort order, read from the address
// (#/livres?statut=lu&tri=title…), so « back » restores them; how far the
// list was scrolled, read from the router's state.
// Output: the « Livres » view: title, status
// tabs with their counts, search, sort and tag filter, then the grid of
// matching books, with their stars when sorted by rating. A click on a
// book opens its page. A saved quote picked at
// random is beside the title. A search for a book she does not have leads to
// the add-a-book page, as does an empty library. After 30 days without an
// export, a line reminds of it.
// Effects: database (live reads of books and tags); navigation (address
// updates, book page); scrolls the page when coming back.
function BookList({ title }: { title: ReactNode }) {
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
  const [lastExport] = useState(() => loadLastExport())
  const [now] = useState(() => new Date())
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

  if (!books || !tags || !categories) {
    return (
      <Page>
        {title}
        <Message role="status">Chargement…</Message>
      </Page>
    )
  }

  if (books.length === 0) {
    return (
      <Page>
        {title}
        <Message>
          La bibliothèque est vide pour l’instant. <TextLink to={paths.addBook}>Ajouter un livre</TextLink>
        </Message>
      </Page>
    )
  }

  const shown = visibleBooks(books, state, dayOf(new Date()).slice(0, 7))
  // Offered only when no book at all has this text: a tab or a tag may hide it.
  const search = state.filters.search.trim()
  const unknown = search !== '' && tabCounts(books, { tagIds: [], search }).tous === 0
  const addSearch = serializeAddBookState({ title: search, author: '', status: DEFAULT_STATUS }).toString()

  return (
    <Page ref={pageRef}>
      <Top>
        {title}
        <RandomQuote books={books} />
      </Top>
      {isExportDue(lastExport, books.map((book) => book.createdAt), now) && (
        <Message>
          {lastExportText(lastExport).replace(/\.$/, '')}. <TextLink to={paths.settings}>Exporter les données</TextLink>
        </Message>
      )}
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
        <Message role="status">
          Aucun livre ne correspond à ces filtres.
          {unknown && (
            <>
              {' '}
              <TextLink to={`${paths.addBook}?${addSearch}`}>Ajouter ce livre</TextLink>
            </>
          )}
        </Message>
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

// In one piece in a wide window: the quote beside it shrinks instead.
const Title = styled(ViewTitle<View>)`
  flex: none;

  @media ${({ theme }) => theme.narrow.window} {
    flex: 0 1 auto;
  }
`

const Top = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing.lg};
`

const TextLink = styled(Link)`
  color: ${({ theme }) => theme.text.main};
`

const Message = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.text.muted};
`
