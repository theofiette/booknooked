import type { ReactNode } from 'react'
import styled from 'styled-components'
import { booksOfIds, countGoalName, countProgress, monthPlaces, monthsSummary, type GoalMonth } from '../domain/goals'
import { monthName } from '../domain/readingPlan'
import { STATUS_LABELS } from '../domain/status'
import type { Book, BookGoal, BoxesGoal, CountGoal, Goal, ListGoal, Tag } from '../domain/types'
import { pickAt } from '../domain/variety'
import { emptySlot, goalWindow, monthBox, seal, stamps, tickBox } from '../theme/quilt/look'
import { serifTitle } from '../theme/mixins'
import { BookCover } from './BookCover'
import { TextButton } from './Button'
import { GoalTick } from './GoalTick'
import { Icon } from './Icon'
import { IconButton } from './IconButton'

/** What every kind of goal needs to be shown. */
interface CardProps {
  books: readonly Book[]
  tags: readonly Tag[]
  year: number
  today: string // 'YYYY-MM-DD'
  onOpen: (book: Book) => void
  onEdit: () => void
}

// GoalCard
// Inputs: goal, the goal shown; books and tags, all of them; year, the year
// shown; today, the current day; onOpen, called with the book clicked; onEdit,
// called on the pencil; onTick, called with the id of a box and whether it is done.
// Output: the window of the goal, with its name, its progress and its content:
// twelve months, stamps, one book, a list of books or boxes.
// Effects: none besides calling the handlers.
export function GoalCard({
  goal,
  onTick,
  ...props
}: CardProps & { goal: Goal; onTick: (boxId: string, done: boolean) => void }) {
  switch (goal.kind) {
    case undefined:
      return <CountCard goal={goal} {...props} />
    case 'book':
      return <OneBookCard goal={goal} {...props} />
    case 'list':
      return <ListCard goal={goal} {...props} />
    case 'boxes':
      return <BoxesCard goal={goal} onEdit={props.onEdit} onTick={onTick} />
  }
}

// CountCard
// Inputs: goal, a number of books; the others, see GoalCard.
// Output: its window: the twelve months of a monthly goal, or the stamps of a
// yearly one with their seal; then, when it applies, the books that cannot
// count for lack of a language, or the way to replace a deleted tag.
// Effects: none besides calling the handlers.
function CountCard({ goal, books, tags, year, today, onOpen, onEdit }: CardProps & { goal: CountGoal }) {
  const tag = tags.find((t) => t.id === goal.tagId)
  const name = countGoalName(goal, tag?.name)
  const { books: counted, months, withoutLanguage } = countProgress(goal, books, year, today)
  const monthly = goal.period === 'month'
  const tagDeleted = goal.tagId !== undefined && tag === undefined
  return (
    <Window aria-label={name}>
      <Head name={name} progress={monthly && !tagDeleted ? monthsSummary(months) : undefined} onEdit={onEdit} />
      {!monthly && !tagDeleted && (
        <Seal>
          <strong>{counted.length}</strong>
          <span>sur {goal.count}</span>
        </Seal>
      )}
      {tagDeleted ? (
        <Missing text="Le tag de cet objectif n’existe plus." action="Choisir un autre tag" onEdit={onEdit} />
      ) : monthly ? (
        <Months>
          {months.map((month, i) => (
            <MonthBox key={month.month} month={month} index={i} count={goal.count} onOpen={onOpen} />
          ))}
        </Months>
      ) : (
        <Stamps>
          {counted.map((book, i) => (
            <li key={book.id}>
              <Stamp $tilt={pickAt(stamps.tilts, i)}>
                <CoverButton book={book} size="stamp" onOpen={onOpen} />
              </Stamp>
            </li>
          ))}
          {slots(Math.min(goal.count, stamps.maxSlots) - counted.length)}
        </Stamps>
      )}
      {withoutLanguage > 0 && (
        <Note>
          {withoutLanguage === 1
            ? '1 livre lu sans langue ne compte pas.'
            : `${withoutLanguage} livres lus sans langue ne comptent pas.`}
        </Note>
      )}
    </Window>
  )
}

// MonthBox
// Inputs: month, the month and its books; index, its place in the year; count,
// the number of books to read; onOpen, called with the book clicked.
// Output: the box of one month: its name, its covers, the places still empty
// and a round tick once the number is reached. A month missed or before the
// goal is faded.
// Effects: none besides calling onOpen.
function MonthBox({
  month: { month, books, state, reached },
  index,
  count,
  onOpen,
}: {
  month: GoalMonth
  index: number
  count: number
  onOpen: (book: Book) => void
}) {
  const faded = state === 'before' || (state === 'past' && !reached)
  const { empty, columns } = monthPlaces({ books, state }, count, monthBox.maxSlots)
  return (
    <Month $current={state === 'current'} $faded={faded}>
      <MonthName>
        <span aria-hidden="true">{shortMonth(month)}</span>
        <Hidden>
          {monthName(month)}
          {state !== 'before' && ` : ${books.length} sur ${count}`}
        </Hidden>
      </MonthName>
      <MonthBooks $columns={columns}>
        {books.map((book) => (
          <li key={book.id}>
            <CoverButton book={book} size={columns === 1 ? 'band' : 'mini'} onOpen={onOpen} />
          </li>
        ))}
        {slots(empty)}
      </MonthBooks>
      {reached && (
        <Reached $color={pickAt(monthBox.tickColors, index)} aria-hidden="true">
          <Icon name="check" />
        </Reached>
      )}
    </Month>
  )
}

// OneBookCard
// Inputs: goal, one book to read; the others, see GoalCard.
// Output: its window: the cover, « Lire » and the title, the author and the
// status, ticked by itself once the book is read; or the way to replace a
// deleted book.
// Effects: none besides calling the handlers.
function OneBookCard({ goal, books, onOpen, onEdit }: CardProps & { goal: BookGoal }) {
  const book = books.find((b) => b.id === goal.bookId)
  if (!book) {
    return (
      <Window aria-label="Lire un livre">
        <Head name="Lire un livre" onEdit={onEdit} />
        <Missing text="Le livre de cet objectif n’existe plus." action="Choisir un autre livre" onEdit={onEdit} />
      </Window>
    )
  }
  const status = STATUS_LABELS[book.status]
  return (
    <Window aria-label={`Lire ${book.title}`}>
      <One>
        <CoverButton book={book} size="preview" onOpen={onOpen} />
        <div>
          <Head name={`Lire ${book.title}`} onEdit={onEdit} />
          {book.authors.length > 0 && <p>{book.authors.join(', ')}</p>}
          <Status>
            <GoalTick done={book.status === 'lu'} label={book.status === 'lu' ? 'Fait' : 'À faire'} />
            {status}
          </Status>
        </div>
      </One>
    </Window>
  )
}

// ListCard
// Inputs: goal, a list of books; the others, see GoalCard.
// Output: its window: « 3 sur 5 », then each book, ticked by itself once it is
// read; or the way to choose others when all are deleted.
// Effects: none besides calling the handlers.
function ListCard({ goal, books, onOpen, onEdit }: CardProps & { goal: ListGoal }) {
  const listed = booksOfIds(goal.bookIds, books)
  return (
    <Window aria-label={goal.name}>
      <Head
        name={goal.name}
        progress={listed.length > 0 ? `${listed.filter((b) => b.status === 'lu').length} sur ${listed.length}` : undefined}
        onEdit={onEdit}
      />
      {listed.length === 0 ? (
        <Missing text="Les livres de cette liste n’existent plus." action="Choisir d’autres livres" onEdit={onEdit} />
      ) : (
        <Rows>
          {listed.map((book) => (
            <Row key={book.id} $done={book.status === 'lu'}>
              <GoalTick done={book.status === 'lu'} label={book.status === 'lu' ? 'Fait' : 'À faire'} />
              <CoverButton book={book} size="row" onOpen={onOpen} />
              <span>
                <RowTitle>{book.title}</RowTitle>
                <small>{book.authors.join(', ')}</small>
              </span>
            </Row>
          ))}
        </Rows>
      )}
    </Window>
  )
}

// BoxesCard
// Inputs: goal, boxes to tick; onEdit and onTick, see GoalCard.
// Output: its window: « 2 sur 4 », then each box with its text. A click on the
// text ticks the box too.
// Effects: none besides calling the handlers.
function BoxesCard({
  goal,
  onEdit,
  onTick,
}: {
  goal: BoxesGoal
  onEdit: () => void
  onTick: (boxId: string, done: boolean) => void
}) {
  return (
    <Window aria-label={goal.name}>
      <Head
        name={goal.name}
        progress={`${goal.boxes.filter((b) => b.done).length} sur ${goal.boxes.length}`}
        onEdit={onEdit}
      />
      <Rows>
        {goal.boxes.map((box) => (
          <Row key={box.id} $done={box.done}>
            <BoxLabel>
              <GoalTick done={box.done} label={box.text} onChange={(done) => onTick(box.id, done)} />
              <RowTitle aria-hidden="true">{box.text}</RowTitle>
            </BoxLabel>
          </Row>
        ))}
      </Rows>
    </Window>
  )
}

// Head
// Inputs: name, the name of the goal; progress, such as « 3 sur 5 »
// (optional); onEdit, called on the pencil.
// Output: the top of a window. Effects: none besides calling onEdit.
function Head({ name, progress, onEdit }: { name: string; progress?: string; onEdit: () => void }) {
  return (
    <Header>
      <h2>{name}</h2>
      {progress && <span>{progress}</span>}
      <IconButton type="button" aria-label={`Modifier l’objectif « ${name} »`} onClick={onEdit}>
        <Icon name="edit" />
      </IconButton>
    </Header>
  )
}

// Missing
// Inputs: text, what was deleted; action, the label of the button; onEdit,
// called on a click. Output: a sentence and a button. Effects: none besides calling onEdit.
function Missing({ text, action, onEdit }: { text: string; action: string; onEdit: () => void }): ReactNode {
  return (
    <>
      <Note>{text}</Note>
      <TextButton type="button" onClick={onEdit}>
        {action}
      </TextButton>
    </>
  )
}

// CoverButton
// Inputs: book; size, see BookCover; onOpen, called with the book on a click.
// Output: its cover, as a button. Effects: none besides calling onOpen.
function CoverButton({
  book,
  size,
  onOpen,
}: {
  book: Book
  size: 'band' | 'mini' | 'stamp' | 'row' | 'preview'
  onOpen: (book: Book) => void
}) {
  return (
    <Cover type="button" title={book.title} aria-label={book.title} onClick={() => onOpen(book)}>
      <BookCover url={book.coverUrl} title={book.title} size={size} />
    </Cover>
  )
}

/** Draws the places of the books still to read. In: how many (none if not
 * above 0). Out: list items, hidden from screen readers. Effects: none. */
function slots(count: number): ReactNode {
  return Array.from({ length: Math.max(0, count) }, (_, i) => <Slot key={`slot-${i}`} aria-hidden="true" />)
}

const SHORT_MONTHS = ['Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.']

/** Names a month in short. In: 'YYYY-MM'. Out: « Janv. ». Effects: none. */
function shortMonth(month: string): string {
  return SHORT_MONTHS[Number(month.slice(5)) - 1] ?? month
}

const Window = styled.section`
  position: relative;
  z-index: 1;
  flex: 1;
  min-width: 0;
  padding: ${goalWindow.padding};
  border-radius: ${goalWindow.radius};
  background: ${({ theme }) => theme.surface.windowSolid};
  box-shadow: ${goalWindow.shadow};

  & p {
    margin: 0;
  }
`

const Header = styled.div`
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: ${goalWindow.titleGap};
  margin-bottom: ${({ theme }) => theme.spacing.sm};
  padding-right: ${goalWindow.editRoom};

  & > h2 {
    ${serifTitle}
    min-width: 0;
    margin: 0;
    font-size: ${({ theme }) => theme.fontSizes.sectionTitle};
    overflow-wrap: anywhere;
  }

  & > span {
    color: ${({ theme }) => theme.text.muted};
    font-size: ${goalWindow.progressSize};
  }

  & > button {
    position: absolute;
    top: 0;
    right: 0;
  }
`

const Months = styled.ol`
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: ${monthBox.gap};
  margin: 0;
  padding: 0;
  list-style: none;
`

const Month = styled.li<{ $current: boolean; $faded: boolean }>`
  position: relative;
  min-width: 0;
  padding: ${monthBox.padding};
  border: ${monthBox.line};
  border-radius: ${monthBox.radius};
  background: ${({ $current }) => ($current ? monthBox.current : monthBox.background)};
  opacity: ${({ $faded }) => ($faded ? monthBox.faded : 1)};
`

const MonthName = styled.div`
  margin-bottom: ${({ theme }) => theme.spacing.xs};
  font-size: ${monthBox.nameSize};
`

/** Read by screen readers only. */
const Hidden = styled.span`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
`

// Either usual covers, that overlap when there is no room for both (each place
// shrinks, its cover does not, and the last one stays whole), or a small grid.
const MonthBooks = styled.ul<{ $columns: number }>`
  display: ${({ $columns }) => ($columns === 1 ? 'flex' : 'grid')};
  grid-template-columns: repeat(${({ $columns }) => $columns}, minmax(0, 1fr));
  align-content: start;
  gap: ${({ $columns }) => ($columns === 1 ? 0 : monthBox.gridGap)};
  min-height: calc(${monthBox.coverWidth} * 1.5);
  margin: 0;
  padding: 0;
  list-style: none;

  & > li {
    flex: 0 1 ${monthBox.coverWidth};
    min-width: ${({ $columns }) => ($columns === 1 ? monthBox.coverEdge : 0)};
  }

  & > li:last-child {
    flex-shrink: 0;
  }

  & > li > button {
    width: ${({ $columns }) => ($columns === 1 ? 'auto' : '100%')};
  }
`

const Slot = styled.li`
  box-sizing: border-box;
  aspect-ratio: ${({ theme }) => theme.layout.coverAspectRatio};
  border: ${emptySlot.line};
  border-radius: ${emptySlot.radius};
`

const Reached = styled.span<{ $color: string }>`
  position: absolute;
  right: ${monthBox.tick.offset};
  bottom: ${monthBox.tick.offset};
  display: flex;
  align-items: center;
  justify-content: center;
  width: ${monthBox.tick.size};
  height: ${monthBox.tick.size};
  border-radius: ${({ theme }) => theme.radii.pill};
  background: ${({ $color }) => $color};
  box-shadow: ${monthBox.tick.shadow};
  font-size: ${monthBox.tick.font};
  pointer-events: none;
`

const Seal = styled.p`
  position: absolute;
  top: ${seal.top};
  right: ${seal.right};
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: ${seal.size};
  height: ${seal.size};
  border-radius: ${({ theme }) => theme.radii.pill};
  background: ${seal.background};
  box-shadow: ${seal.shadow};
  color: ${seal.color};
  font-size: ${seal.textSize};
  transform: ${seal.tilt};

  & > strong {
    ${serifTitle}
    font-size: ${seal.countSize};
  }
`

const Stamps = styled.ul`
  display: grid;
  grid-template-columns: repeat(auto-fill, ${stamps.column});
  justify-content: space-between;
  gap: ${stamps.gap};
  margin: ${stamps.margin};
  padding: 0;
  list-style: none;
`

const Stamp = styled.span<{ $tilt: string }>`
  display: block;
  padding: ${stamps.padding};
  background: ${stamps.background};
  filter: ${stamps.shadow};
  transform: ${({ $tilt }) => $tilt};
`

const Cover = styled.button`
  display: block;
  flex: none;
  padding: 0;
  border: none;
  background: none;
  font: inherit;
  text-align: left;
  cursor: pointer;
`

const One = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing.md};

  & > div {
    flex: 1;
    min-width: 0;
  }
`

const Status = styled.p`
  display: flex;
  align-items: center;
  gap: ${tickBox.rowGap};
  min-height: ${tickBox.rowHeight};
`

const Rows = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;
`

const RowTitle = styled.span``

const Row = styled.li<{ $done: boolean }>`
  display: flex;
  align-items: center;
  gap: ${tickBox.rowGap};
  min-height: ${tickBox.rowHeight};
  padding: ${({ theme }) => theme.spacing.xs} 0;
  font-size: ${tickBox.fontSize};
  line-height: ${({ theme }) => theme.lineHeights.band};

  & > span:last-child {
    display: flex;
    flex-direction: column;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  & small {
    color: ${({ theme }) => theme.text.muted};
    font-size: ${({ theme }) => theme.fontSizes.small};
  }

  & ${RowTitle} {
    text-decoration-line: ${({ $done }) => ($done ? 'line-through' : 'none')};
    text-decoration-color: ${tickBox.struck};
  }
`

const BoxLabel = styled.label`
  display: flex;
  align-items: center;
  gap: ${tickBox.rowGap};
  min-width: 0;
  overflow-wrap: anywhere;
  cursor: pointer;
`

const Note = styled.p`
  && {
    margin: ${({ theme }) => theme.spacing.sm} 0;
  }

  color: ${({ theme }) => theme.text.muted};
  font-size: ${({ theme }) => theme.fontSizes.small};
`
