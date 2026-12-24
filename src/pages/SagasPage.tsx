import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import styled from 'styled-components'
import { parseSagasPlace, type SagaBookPageState, type SagasPlace } from '../app/listReturn'
import { bookPath, paths } from '../app/routes'
import { Input } from '../components/Field'
import { PageTitle } from '../components/PageTitle'
import { SagaProposals } from '../components/SagaProposals'
import { SagaSection } from '../components/SagaSection'
import { refuseSaga, setBookSaga, updateSaga } from '../db/sagas'
import { serializeAddBookState } from '../domain/addBookState'
import { DEFAULT_STATUS } from '../domain/book'
import { checkSagaName, sagaProposals, sagaRows, searchSagas } from '../domain/sagas'
import type { Book, Saga } from '../domain/types'
import { useBooks } from '../hooks/useBooks'
import { useSagas } from '../hooks/useSagas'

// SagasPage
// Inputs: the search and how far the page was scrolled, read from the router's state.
// Output: the Sagas page (#/sagas): the sagas guessed from the titles, to
// confirm or refuse; a search field; then the sagas found, from A to Z, each with its volumes read,
// in progress, planned and missing. A click on a book opens its page; on a
// missing volume, the add-a-book page, which searches the name of the saga.
// Effects: database (live reads of books and sagas; saves an answer or a
// changed saga at once); navigation; scrolls the page when coming back.
export function SagasPage() {
  const books = useBooks()
  const sagas = useSagas()
  const navigate = useNavigate()
  const location = useLocation()
  const [place] = useState(() => parseSagasPlace(location.state))
  const [search, setSearch] = useState(place?.search ?? '')
  const [failed, setFailed] = useState(false)
  const pageRef = useRef<HTMLDivElement>(null)
  const restored = useRef(false)
  const loaded = books !== undefined && sagas !== undefined
  const rows = useMemo(() => sagaRows(sagas ?? [], books ?? []), [sagas, books])
  const found = useMemo(() => searchSagas(rows, search), [rows, search])
  const proposals = useMemo(() => sagaProposals(books ?? []), [books])

  // Scrolls to where the page was, once, as soon as the sagas are there. The
  // window (<main>), shared by every page, scrolls, not the page itself.
  useLayoutEffect(() => {
    const scroller = pageRef.current?.closest('main')
    if (!loaded || restored.current || !scroller) {
      return
    }
    restored.current = true
    scroller.scrollTop = place?.scroll ?? 0
  }, [loaded, place])

  // leaveFor
  // In: the address to open, and the state given to it from the place of this
  // page. Out: nothing.
  // Effects: navigation. Notes the place of this page on its own history
  // entry first, for the browser's « back ».
  function leaveFor(to: string, stateFrom?: (left: SagasPlace) => SagaBookPageState) {
    const left: SagasPlace = { search, scroll: pageRef.current?.closest('main')?.scrollTop ?? 0 }
    void navigate(paths.sagas, { replace: true, state: left })
    void navigate(to, { state: stateFrom?.(left) })
  }

  // openBook
  // In: the book clicked. Out: nothing.
  // Effects: navigation to its page, whose « Retour » leads back here.
  function openBook(book: Book) {
    leaveFor(bookPath(book.id), (left) => ({ sagasPlace: left }))
  }

  // addVolume
  // In: the saga that misses a volume. Out: nothing.
  // Effects: navigation to the add-a-book page, which searches its name.
  function addVolume(saga: Saga) {
    const query = serializeAddBookState({ title: saga.name, author: '', status: DEFAULT_STATUS })
    leaveFor(`${paths.addBook}?${query.toString()}`)
  }

  // save
  // In: a change of the database, already started. Out: a promise of true
  // once it is saved, false if it failed.
  // Effects: shows an error message if it fails.
  async function save(change: Promise<unknown>): Promise<boolean> {
    setFailed(false)
    try {
      await change
      return true
    } catch (error) {
      console.error('Could not save the saga', error)
      setFailed(true)
      return false
    }
  }

  return (
    <Page ref={pageRef}>
      <PageTitle>Sagas</PageTitle>
      {failed && <ErrorText role="alert">La modification a échoué. Réessayer.</ErrorText>}
      {!loaded && <Message role="status">Chargement…</Message>}
      {proposals.length > 0 && (
        <SagaProposals
          proposals={proposals}
          onConfirm={({ book, guess }) => void save(setBookSaga(book.id, guess.name, guess.volume))}
          onRefuse={({ book }) => void save(refuseSaga(book.id))}
        />
      )}
      {loaded && rows.length === 0 && proposals.length === 0 && (
        <Message>Aucune saga pour l’instant. La saga d’un livre s’ajoute sur sa page.</Message>
      )}
      {rows.length > 0 && (
        <Input
          type="search"
          aria-label="Saga, titre ou auteur"
          placeholder="Saga, titre ou auteur"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      )}
      {rows.length > 0 && found.length === 0 && (
        <Message role="status">Aucune saga ne correspond à cette recherche.</Message>
      )}
      {found.map((row) => (
        <SagaSection
          key={row.saga.id}
          row={row}
          check={(name) => checkSagaName(name, sagas ?? [], row.saga.id)}
          onSave={(values) => save(updateSaga(row.saga.id, values))}
          onOpen={openBook}
          onAdd={() => addVolume(row.saga)}
        />
      ))}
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

const Message = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.text.muted};
`

const ErrorText = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.text.error};
`
