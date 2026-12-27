import styled from 'styled-components'
import { booksOfIds, countProgress, goalName, monthsSummary, type GoalMonth } from '../domain/goals'
import { monthName, shortMonthName } from '../domain/readingPlan'
import { STATUS_LABELS } from '../domain/status'
import type { Book, BookGoal, BoxesGoal, CountGoal, Goal, ListGoal, Tag } from '../domain/types'
import { serifTitle } from '../theme/mixins'
import { goalSheet } from '../theme/whimsical/look'
import { TextButton } from './Button'
import { CoverButton } from './CoverButton'
import type { GoalDrag } from './GoalSheet'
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
  onRead: (book: Book, read: boolean) => void
  justRead: ReadonlyMap<string, Book> // by id, the books ticked since the page opened
  onEdit: () => void
  drag?: GoalDrag // absent = alone on the sheet, it cannot be moved
}

// GoalCard
// Inputs: goal, the goal shown; books and tags, all of them; year, the year
// shown; today, the current day; onOpen, called with the book clicked; onRead,
// called with a book when its box is ticked, or unticked; justRead, the books
// whose box can still be unticked; onEdit,
// called on the pencil; drag, what moves it (see GoalSheet); onTick, called with the id of a box and whether it is done.
// Output: the goal, written on the sheet, with its name, its progress and its
// content: twelve months, covers, one book, a list of books or boxes.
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
      return <BoxesCard goal={goal} onEdit={props.onEdit} drag={props.drag} onTick={onTick} />
  }
}

// CountCard
// Inputs: goal, a number of books; the others, see GoalCard.
// Output: its card: the twelve months of a monthly goal, or the covers of a
// yearly one, followed by the numbers of the books to come (not above
// goalSheet.maxNumbers); then, when it applies, the books that cannot
// count for lack of a language, or the way to replace a deleted tag.
// Effects: none besides calling the handlers.
function CountCard({ goal, books, tags, year, today, onOpen, onEdit, drag }: CardProps & { goal: CountGoal }) {
  const tag = tags.find((t) => t.id === goal.tagId)
  const name = goalName(goal, books, tags)
  const { books: counted, months, withoutLanguage } = countProgress(goal, books, year, today)
  const monthly = goal.period === 'month'
  const toCome = goal.count > goalSheet.maxNumbers ? 0 : Math.max(0, goal.count - counted.length)
  const tagDeleted = goal.tagId !== undefined && tag === undefined
  return (
    <Card aria-label={name}>
      <Head name={name} progress={tagDeleted ? undefined : monthly ? monthsSummary(months) : `${counted.length} sur ${goal.count}`} onEdit={onEdit} drag={drag} />
      {tagDeleted ? (
        <Missing text="Le tag de cet objectif n’existe plus." action="Choisir un autre tag" onEdit={onEdit} />
      ) : monthly ? (
        <Months>
          {months.map((month) => (
            <MonthBox key={month.month} month={month} count={goal.count} onOpen={onOpen} />
          ))}
        </Months>
      ) : (
        <Covers>
          {counted.map((book) => (
            <li key={book.id}>
              <CoverButton book={book} size="band" onOpen={onOpen} />
            </li>
          ))}
          {Array.from({ length: toCome }, (_, i) => (
            <li key={i} aria-hidden="true">
              <Place>{counted.length + i + 1}</Place>
            </li>
          ))}
        </Covers>
      )}
      {withoutLanguage > 0 && (
        <Note>
          {withoutLanguage === 1
            ? '1 livre lu sans langue ne compte pas.'
            : `${withoutLanguage} livres lus sans langue ne comptent pas.`}
        </Note>
      )}
    </Card>
  )
}

// MonthBox
// Inputs: month, the month and its books; count, the number of books to read;
// onOpen, called with the book clicked.
// Output: one month of the line: its covers in a pile, a dot, full once the
// number is reached and circled for the current month, its name, and « 1 sur 2 »
// once it has begun (only read aloud when one book is enough). A month before
// the goal is faded.
// Effects: none besides calling onOpen.
function MonthBox({
  month: { month, books, state, reached },
  count,
  onOpen,
}: {
  month: GoalMonth
  count: number
  onOpen: (book: Book) => void
}) {
  const begun = state === 'past' || state === 'current'
  const progress = begun ? `${books.length} sur ${count}` : undefined
  return (
    <Month
      aria-label={progress ? `${monthName(month)}, ${progress}` : monthName(month)}
      aria-current={state === 'current' ? 'date' : undefined}
      $faded={state === 'before'}
    >
      <Pile>
        {books.map((book) => (
          <li key={book.id}>
            <CoverButton book={book} size="band" onOpen={onOpen} />
          </li>
        ))}
      </Pile>
      <Line aria-hidden="true">
        <Dot $reached={reached} $current={state === 'current'} />
      </Line>
      <MonthName aria-hidden="true" $current={state === 'current'}>
        {shortMonthName(month)}
        {count > 1 && progress && <span>{progress}</span>}
      </MonthName>
    </Month>
  )
}

// OneBookCard
// Inputs: goal, one book to read; the others, see GoalCard.
// Output: its card: the cover, the name of the goal (« Lire » and the title of
// the book, unless the user chose another), the author and the
// status, ticked once the book is read; or the way to replace a
// deleted book.
// Effects: none besides calling the handlers.
function OneBookCard({ goal, books, tags, onOpen, onRead, justRead, onEdit, drag }: CardProps & { goal: BookGoal }) {
  const book = books.find((b) => b.id === goal.bookId)
  const name = goalName(goal, books, tags)
  if (!book) {
    return (
      <Card aria-label={name}>
        <Head name={name} onEdit={onEdit} drag={drag} />
        <Missing text="Le livre de cet objectif n’existe plus." action="Choisir un autre livre" onEdit={onEdit} />
      </Card>
    )
  }
  const status = STATUS_LABELS[book.status]
  return (
    <Card aria-label={name}>
      <One>
        <CoverButton book={book} size="preview" onOpen={onOpen} />
        <div>
          <Head name={name} onEdit={onEdit} drag={drag} />
          {book.authors.length > 0 && <p>{book.authors.join(', ')}</p>}
          <Status>
            <ReadTick book={book} onRead={onRead} justRead={justRead} />
            {status}
          </Status>
        </div>
      </One>
    </Card>
  )
}

// ReadTick
// Inputs: book, a book of a goal; onRead and justRead, see GoalCard.
// Output: its box, ticked when the book is read. A click sets the book to
// « lu »; the box of a book read before the page opened cannot be unticked.
// Effects: none besides calling onRead.
function ReadTick({ book, onRead, justRead }: Pick<CardProps, 'onRead' | 'justRead'> & { book: Book }) {
  const read = book.status === 'lu'
  return (
    <GoalTick
      done={read}
      label={`Lu : ${book.title}`}
      onChange={read && !justRead.has(book.id) ? undefined : (done) => onRead(book, done)}
    />
  )
}

// ListCard
// Inputs: goal, a list of books; the others, see GoalCard.
// Output: its card: « 3 sur 5 », then each book, ticked once it is read; or the way to choose others when all are deleted.
// Effects: none besides calling the handlers.
function ListCard({ goal, books, onOpen, onRead, justRead, onEdit, drag }: CardProps & { goal: ListGoal }) {
  const listed = booksOfIds(goal.bookIds, books)
  return (
    <Card aria-label={goal.name}>
      <Head
        name={goal.name}
        progress={listed.length > 0 ? `${listed.filter((b) => b.status === 'lu').length} sur ${listed.length}` : undefined}
        onEdit={onEdit}
        drag={drag}
      />
      {listed.length === 0 ? (
        <Missing text="Les livres de cette liste n’existent plus." action="Choisir d’autres livres" onEdit={onEdit} />
      ) : (
        <Rows>
          {listed.map((book) => (
            <Row key={book.id} $done={book.status === 'lu'}>
              <ReadTick book={book} onRead={onRead} justRead={justRead} />
              <CoverButton book={book} size="band" onOpen={onOpen} />
              <span>
                <RowTitle>{book.title}</RowTitle>
                <small>{book.authors.join(', ')}</small>
              </span>
            </Row>
          ))}
        </Rows>
      )}
    </Card>
  )
}

// BoxesCard
// Inputs: goal, boxes to tick; onEdit and onTick, see GoalCard.
// Output: its card: « 2 sur 4 », then each box with its text. A click on the
// text ticks the box too.
// Effects: none besides calling the handlers.
function BoxesCard({
  goal,
  onEdit,
  drag,
  onTick,
}: {
  goal: BoxesGoal
  onEdit: () => void
  drag?: GoalDrag
  onTick: (boxId: string, done: boolean) => void
}) {
  return (
    <Card aria-label={goal.name}>
      <Head
        name={goal.name}
        progress={`${goal.boxes.filter((b) => b.done).length} sur ${goal.boxes.length}`}
        onEdit={onEdit}
        drag={drag}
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
    </Card>
  )
}

// Head
// Inputs: name, the name of the goal; progress, such as « 3 sur 5 »
// (optional); onEdit, called on the pencil; drag, what moves the goal (optional).
// Output: the top of a card, by which the goal is dragged; its handle also
// moves it with the arrow keys. Effects: none besides calling the handlers.
function Head({
  name,
  progress,
  onEdit,
  drag,
}: {
  name: string
  progress?: string
  onEdit: () => void
  drag?: GoalDrag
}) {
  return (
    <Header {...drag?.listeners} $movable={drag !== undefined}>
      <h2>{name}</h2>
      {progress && <span>{progress}</span>}
      <Tools>
        {drag && (
          <IconButton type="button" aria-label={`Déplacer l’objectif « ${name} »`} title="Déplacer" onKeyDown={drag.onKeyDown}>
            <Icon name="dragHandle" />
          </IconButton>
        )}
        <IconButton type="button" aria-label={`Modifier l’objectif « ${name} »`} onClick={onEdit}>
          <Icon name="edit" />
        </IconButton>
      </Tools>
    </Header>
  )
}

// Missing
// Inputs: text, what was deleted; action, the label of the button; onEdit,
// called on a click. Output: a sentence and a button. Effects: none besides calling onEdit.
function Missing({ text, action, onEdit }: { text: string; action: string; onEdit: () => void }) {
  return (
    <>
      <Note>{text}</Note>
      <TextButton type="button" onClick={onEdit}>
        {action}
      </TextButton>
    </>
  )
}

const Card = styled.section`
  & p {
    margin: 0;
  }

  & small {
    color: ${goalSheet.mutedInk};
  }
`

const Header = styled.div<{ $movable: boolean }>`
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 ${({ theme }) => theme.spacing.md};
  margin-bottom: ${({ theme }) => theme.spacing.md};
  padding-right: ${goalSheet.toolsRoom};
  cursor: ${({ $movable }) => ($movable ? 'grab' : 'auto')};
  user-select: ${({ $movable }) => ($movable ? 'none' : 'auto')}; /* a drag selects no text */

  & > h2 {
    ${serifTitle}
    min-width: 0;
    margin: 0;
    font-size: ${({ theme }) => theme.fontSizes.sectionTitle};
    overflow-wrap: anywhere;
  }

  & > span {
    color: ${goalSheet.mutedInk};
    font-size: ${({ theme }) => theme.fontSizes.small};
  }

`

const Tools = styled.div`
  position: absolute;
  top: 0;
  right: 0;
  display: flex;
`

const Months = styled.ol`
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  margin: 0;
  padding: 0;
  list-style: none;

  @media ${({ theme }) => theme.narrow.window} {
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }
`

const Dot = styled.span<{ $reached: boolean; $current: boolean }>`
  box-sizing: border-box;
  width: ${goalSheet.months.dot};
  height: ${goalSheet.months.dot};
  border: ${goalSheet.months.dotBorder};
  border-radius: 50%;
  position: relative; /* above the line */
  background: ${({ $reached }) => ($reached ? goalSheet.months.reached : goalSheet.months.empty)};
  outline: ${({ $current }) => ($current ? goalSheet.months.currentRing : 'none')};
  outline-offset: ${goalSheet.months.currentRingGap};
`

const MonthName = styled.span<{ $current: boolean }>`
  display: flex;
  flex-direction: column;
  align-items: center;
  font-size: ${({ theme }) => theme.fontSizes.small};
  font-weight: ${({ $current }) => ($current ? 'bold' : 'normal')};
  text-align: center;

  /* Smaller: « 3 sur 2 » must not touch the one of the next month. */
  @media ${({ theme }) => theme.narrow.window} {
    & > span {
      font-size: ${({ theme }) => theme.fontSizes.label};
      word-spacing: ${goalSheet.months.narrowWordSpacing};
    }
  }
`

// Each month draws its own piece of the line, so that the line can be cut
// between two rows in a narrow window. It stops at the first and last dots.
const Line = styled.span`
  position: relative;
  display: flex;
  justify-self: stretch;
  justify-content: center;

  &::before {
    content: '';
    position: absolute;
    top: ${goalSheet.months.lineTop};
    right: 0;
    left: 0;
    border-top: ${goalSheet.months.line};
  }

  li:first-child > &::before {
    left: 50%;
  }

  li:last-child > &::before {
    right: 50%;
  }

  @media ${({ theme }) => theme.narrow.window} {
    li:nth-child(7) > &::before {
      left: 50%;
    }

    li:nth-child(6) > &::before {
      right: 50%;
    }
  }
`

// The covers, the dots and the names are three rows shared by all the months
// (subgrid): the dots stay on one line, whatever is written below them.
const Month = styled.li<{ $faded: boolean }>`
  display: grid;
  grid-row: span 3;
  grid-template-rows: subgrid;
  justify-items: center;
  row-gap: ${({ theme }) => theme.spacing.sm};
  min-width: 0;

  @media ${({ theme }) => theme.narrow.window} {
    &:nth-child(n + 7) {
      padding-top: ${({ theme }) => theme.spacing.md};
    }
  }

  & > * {
    opacity: ${({ theme, $faded }) => ($faded ? theme.opacity.emptyMonth : 1)};
  }
`

const Pile = styled.ul`
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  min-height: ${goalSheet.months.coversHeight};
  margin: 0;
  padding: 0;
  list-style: none;

  & > li + li {
    margin-top: calc(${goalSheet.months.pile} - ${goalSheet.months.coversHeight});
  }
`

// The covers stand on ruled lines, as on a shelf.
const Covers = styled.ul`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(${goalSheet.row.cell}, 1fr));
  margin: 0;
  padding: 0;
  list-style: none;

  & > li {
    display: flex;
    align-items: flex-end;
    justify-content: center;
    box-sizing: border-box;
    height: ${goalSheet.row.height};
    border-bottom: ${goalSheet.row.line};
  }
`

const Place = styled.span`
  padding-bottom: ${goalSheet.row.numberGap};
  color: ${goalSheet.mutedInk};
  font-size: ${({ theme }) => theme.fontSizes.small};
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
  gap: ${({ theme }) => theme.spacing.sm};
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
  gap: ${({ theme }) => theme.spacing.sm};
  min-height: ${goalSheet.listRow};
  padding: ${({ theme }) => theme.spacing.xs} 0;
  line-height: ${({ theme }) => theme.lineHeights.band};

  &:not(:last-child) {
    border-bottom: ${goalSheet.listLine};
  }

  & > span:last-child {
    display: flex;
    flex-direction: column;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  & small {
    font-size: ${({ theme }) => theme.fontSizes.small};
  }

  & ${RowTitle} {
    text-decoration-color: ${({ theme }) => theme.text.error};
    text-decoration-line: ${({ $done }) => ($done ? 'line-through' : 'none')};
  }
`

const BoxLabel = styled.label`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.sm};
  min-width: 0;
  overflow-wrap: anywhere;
  cursor: pointer;
`

const Note = styled.p`
  && {
    margin: ${({ theme }) => theme.spacing.sm} 0;
  }

  color: ${goalSheet.mutedInk};
  font-size: ${({ theme }) => theme.fontSizes.small};
`
