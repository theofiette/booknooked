import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import styled from 'styled-components'
import { parseSagasPlace, parseSagaTarget, sagaAnchor, type SagaBookPageState, type SagasPlace } from '../app/listReturn'
import { bookPath, paths } from '../app/routes'
import { Button } from '../components/Button'
import { Input } from '../components/Field'
import { PageTitle } from '../components/PageTitle'
import { SagaDialog } from '../components/SagaDialog'
import { SagaProposals } from '../components/SagaProposals'
import { SagaSection } from '../components/SagaSection'
import { addToSaga, createSaga, deleteSaga, refuseSaga, setBookSaga, updateSaga, type SagaPick } from '../db/sagas'
import { checkSagaName, sagaProposals, sagaRows, searchSagas } from '../domain/sagas'
import type { Book, Saga } from '../domain/types'
import { useBooks } from '../hooks/useBooks'
import { useSagas } from '../hooks/useSagas'

// SagasPage
// Inputs: the search and how far the page was scrolled, read from
// the router's state; or the saga to show, when coming from a book's page.
// Output: the Sagas page (#/sagas): the sagas guessed from the titles, to
// confirm or refuse; a search field and « Nouvelle saga »; then the sagas found, from A to Z, each with its volumes read,
// in progress, planned and missing. A click on a book opens its page; on a
// missing volume, the window that searches a book to put in the saga.
// Effects: database (live reads of books and sagas; saves an answer, or a
// new, changed or deleted saga); navigation; scrolls the page when coming back.
export function SagasPage() {
  const books = useBooks()
  const sagas = useSagas()
  const navigate = useNavigate()
  const location = useLocation()
  const [place] = useState(() => parseSagasPlace(location.state))
  const [target] = useState(() => parseSagaTarget(location.state))
  const [search, setSearch] = useState(place?.search ?? '')
  const [failed, setFailed] = useState(false)
  const [dialog, setDialog] = useState<{ saga: Saga; volume: number } | 'new'>()
  const pageRef = useRef<HTMLDivElement>(null)
  const restored = useRef(false)
  const loaded = books !== undefined && sagas !== undefined
  const rows = useMemo(() => sagaRows(sagas ?? [], books ?? []), [sagas, books])
  const found = useMemo(() => searchSagas(rows, search), [rows, search])
  const proposals = useMemo(() => sagaProposals(books ?? []), [books])

  // Scrolls to where the page was, or to the saga asked for, once, as soon as the sagas are there. The
  // window (<main>), shared by every page, scrolls, not the page itself.
  useLayoutEffect(() => {
    const scroller = pageRef.current?.closest('main')
    if (!loaded || restored.current || !scroller) {
      return
    }
    restored.current = true
    if (target === undefined) {
      scroller.scrollTop = place?.scroll ?? 0
    } else {
      document.getElementById(sagaAnchor(target))?.scrollIntoView()
    }
  }, [loaded, place, target])

  // openBook
  // In: the book clicked. Out: nothing.
  // Effects: navigation to its page, whose « Retour » leads back here. Notes
  // the place of this page on its own history entry first, for the browser's
  // « back ».
  function openBook(book: Book) {
    const left: SagasPlace = { search, scroll: pageRef.current?.closest('main')?.scrollTop ?? 0 }
    const state: SagaBookPageState = { sagasPlace: left }
    void navigate(paths.sagas, { replace: true, state: left })
    void navigate(bookPath(book.id), { state })
  }

  // saveDialog
  // In: the saga typed and the books chosen in the window. Out: a promise of
  // true once they are saved, false if it failed.
  // Effects: database; then closes the window and, for a new saga, clears the
  // search, which could hide it.
  async function saveDialog(values: Pick<Saga, 'name' | 'total'>, picks: readonly SagaPick[]): Promise<boolean> {
    if (dialog === undefined) {
      return false
    }
    const saved = await save(dialog === 'new' ? createSaga(values, picks) : addToSaga(dialog.saga.id, picks))
    if (saved) {
      setDialog(undefined)
      if (dialog === 'new') {
        setSearch('')
      }
    }
    return saved
  }

  // closeDialog
  // In: nothing. Out: nothing. Effects: closes the window, with its error.
  function closeDialog() {
    setDialog(undefined)
    setFailed(false)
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
      {loaded && (
        <Bar>
          {rows.length > 0 && (
            <Input
              type="search"
              aria-label="Saga, titre ou auteur"
              placeholder="Saga, titre ou auteur"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          )}
          <Button type="button" onClick={() => setDialog('new')}>
            Nouvelle saga
          </Button>
        </Bar>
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
          onDelete={() => void save(deleteSaga(row.saga.id))}
          onOpen={openBook}
          onAdd={(volume) => setDialog({ saga: row.saga, volume })}
        />
      ))}
      {dialog && (
        <SagaDialog
          target={dialog === 'new' ? undefined : dialog}
          books={books ?? []}
          sagas={sagas ?? []}
          onSave={saveDialog}
          onCancel={closeDialog}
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

const Bar = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing.md};

  & > ${Input} {
    flex: 1;
    min-width: 0;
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
