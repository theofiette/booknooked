import { useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import styled from 'styled-components'
import { parseScrollPlace, type GoalBookPageState, type ScrollPlace } from '../app/listReturn'
import { bookPath, paths } from '../app/routes'
import { Button } from '../components/Button'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { GoalCard } from '../components/GoalCard'
import { GoalDialog } from '../components/GoalDialog'
import { GoalSheet } from '../components/GoalSheet'
import { Icon } from '../components/Icon'
import { IconButton } from '../components/IconButton'
import { PageTitle } from '../components/PageTitle'
import { restoreStatus, updateBook } from '../db/books'
import { addGoal, deleteGoal, setGoalBox, setGoalOrder, updateGoal } from '../db/goals'
import { firstGoalYear, goalName, goalsOfYear, type GoalInput } from '../domain/goals'
import { parseYear } from '../domain/home'
import { dayOf } from '../domain/readingDates'
import type { Book, Goal } from '../domain/types'
import { useBooks } from '../hooks/useBooks'
import { useGoals } from '../hooks/useGoals'
import { useTags } from '../hooks/useTags'
import { serifTitle } from '../theme/mixins'

// GoalsPage
// Inputs: the year, read from the address (#/objectifs?annee=2026), absent =
// the current one; how far the page was scrolled, read from the router's state.
// Output: the Objectifs page: the arrows go from the year of the first goal to
// the current one, and one that leads nowhere is hidden; « Ajouter un
// objectif »; then the goals of the year, on one sheet of paper. A click on a cover opens the page of the book.
// The box of a book sets it to « lu »; it can be unticked until the page is left.
// Effects: database (live reads; saves, changes, moves and deletes goals; sets
// books to « lu »); navigation
// (address updates, book page); scrolls the page when coming back.
export function GoalsPage() {
  const books = useBooks()
  const tags = useTags()
  const goals = useGoals()
  const navigate = useNavigate()
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const [today] = useState(() => dayOf(new Date()))
  const [place] = useState(() => parseScrollPlace(location.state))
  const [dialog, setDialog] = useState<Goal | 'new'>()
  const [deleting, setDeleting] = useState<Goal>()
  const [justRead, setJustRead] = useState<ReadonlyMap<string, Book>>(new Map()) // as they were before their tick
  const [failed, setFailed] = useState(false)
  const pageRef = useRef<HTMLDivElement>(null)
  const restored = useRef(false)
  const loaded = books !== undefined && tags !== undefined && goals !== undefined

  const currentYear = Number(today.slice(0, 4))
  const firstYear = firstGoalYear(goals ?? [], currentYear)
  const year = Math.min(currentYear, Math.max(firstYear, parseYear(params.get('annee')) ?? currentYear))
  const shown = goalsOfYear(goals ?? [], year)

  // Scrolls to where the page was, once, as soon as the goals are there. The
  // window (<main>), shared by every page, scrolls, not the page itself.
  useLayoutEffect(() => {
    const scroller = pageRef.current?.closest('main')
    if (!loaded || restored.current || !scroller) {
      return
    }
    restored.current = true
    scroller.scrollTop = place?.scroll ?? 0
  }, [loaded, place])

  // showYear
  // In: a year. Out: nothing. Effects: writes the year in the address, in
  // place of the last one: « back » does not go through the years.
  function showYear(next: number) {
    setParams(next === currentYear ? {} : { annee: String(next) }, { replace: true })
  }

  // openBook
  // In: the book clicked. Out: nothing.
  // Effects: navigation to its page, whose « Retour » leads back here. Notes
  // the place of this page on its own history entry first, for the browser's
  // « back ».
  function openBook(book: Book) {
    const left: ScrollPlace = { scroll: pageRef.current?.closest('main')?.scrollTop ?? 0 }
    const state: GoalBookPageState = { goalsSearch: location.search, goalsPlace: left }
    void navigate(paths.goals + location.search, { replace: true, state: left })
    void navigate(bookPath(book.id), { state })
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
      console.error('Could not save the goal', error)
      setFailed(true)
      return false
    }
  }

  // setRead
  // In: a book of a goal, and whether it is read. Out: nothing.
  // Effects: database: sets it to « lu », finished today, even if it had been
  // given up; or, for a book ticked since the page opened, puts it back as it
  // was, at the same place in its list.
  async function setRead(book: Book, read: boolean) {
    const before = justRead.get(book.id)
    if (read && (await save(updateBook(book.id, { status: 'lu', ...(book.status === 'dnf' ? { endDate: dayOf(new Date()) } : {}) })))) {
      setJustRead((all) => new Map(all).set(book.id, book))
    } else if (!read && before) {
      if (await save(restoreStatus(before))) {
        setJustRead((all) => new Map([...all].filter(([id]) => id !== book.id)))
      }
    }
  }

  // saveDialog
  // In: the values typed in the window. Out: a promise of true once they are
  // saved, false if it failed.
  // Effects: database; then closes the window. A new number of books starts
  // now: shows the current year.
  async function saveDialog(input: GoalInput): Promise<boolean> {
    if (dialog === undefined) {
      return false
    }
    const saved = await save(dialog === 'new' ? addGoal(input, year) : updateGoal(dialog.id, input))
    if (saved) {
      setDialog(undefined)
      if (dialog === 'new' && input.kind === undefined && year !== currentYear) {
        showYear(currentYear)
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

  return (
    <Page ref={pageRef}>
      <Header>
        <PageTitle>Objectifs</PageTitle>
        <Tools>
          <Years>
            <YearArrow
              type="button"
              aria-label="Année précédente"
              title="Année précédente"
              $shown={year > firstYear}
              onClick={() => showYear(year - 1)}
            >
              <Icon name="back" />
            </YearArrow>
            <Year aria-live="polite">{year}</Year>
            <YearArrow
              type="button"
              aria-label="Année suivante"
              title="Année suivante"
              $shown={year < currentYear}
              onClick={() => showYear(year + 1)}
            >
              <Icon name="forward" />
            </YearArrow>
          </Years>
          <Button type="button" disabled={!loaded} onClick={() => setDialog('new')}>
            Ajouter un objectif
          </Button>
        </Tools>
      </Header>
      {failed && !dialog && <ErrorText role="alert">La modification a échoué. Réessayer.</ErrorText>}
      {!loaded && <Message role="status">Chargement…</Message>}
      {loaded && shown.length === 0 && (
        <Message>{goals.length === 0 ? 'Aucun objectif pour l’instant.' : `Aucun objectif en ${year}.`}</Message>
      )}
      {loaded && shown.length > 0 && (
        <GoalSheet
          key={year}
          items={shown.map((goal) => ({
            id: goal.id,
            name: goalName(goal, books, tags),
            wide: goal.kind === undefined,
            content: (drag) => (
              <GoalCard
                goal={goal}
                books={books}
                tags={tags}
                year={year}
                today={today}
                drag={drag}
                justRead={justRead}
                onOpen={openBook}
                onRead={(book, read) => void setRead(book, read)}
                onEdit={() => setDialog(goal)}
                onTick={(boxId, done) => void save(setGoalBox(goal.id, boxId, done))}
              />
            ),
          }))}
          version={goals}
          onMove={(ids) => save(setGoalOrder(ids))}
        />
      )}
      {dialog && !deleting && (
        <GoalDialog
          goal={dialog === 'new' ? undefined : dialog}
          books={books ?? []}
          tags={tags ?? []}
          onSave={saveDialog}
          onDelete={() => {
            if (dialog !== 'new') {
              setDeleting(dialog)
              closeDialog()
            }
          }}
          onCancel={closeDialog}
        />
      )}
      {deleting && (
        <ConfirmDialog
          message="Supprimer cet objectif ? Les livres restent dans Mes livres."
          choices={[
            {
              label: 'Supprimer',
              onChoose: () => {
                void save(deleteGoal(deleting.id))
                setDeleting(undefined)
              },
            },
          ]}
          onCancel={() => setDeleting(undefined)}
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
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing.md};
`

const Tools = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.lg};
`

const Years = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.sm};
`

// An arrow that leads nowhere keeps its place, so that the year does not move.
const YearArrow = styled(IconButton)<{ $shown: boolean }>`
  visibility: ${({ $shown }) => ($shown ? 'visible' : 'hidden')};
`

const Year = styled.span`
  ${serifTitle}
  font-size: ${({ theme }) => theme.fontSizes.sectionTitle};
`

const Message = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.text.muted};
`

const ErrorText = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.text.error};
`
