import styled from 'styled-components'
import { booksOfIds, countGoalName, countProgress, monthsSummary, type GoalMonth } from '../domain/goals'
import { monthName } from '../domain/readingPlan'
import { STATUS_LABELS } from '../domain/status'
import type { Book, BookGoal, BoxesGoal, CountGoal, Goal, ListGoal, Tag } from '../domain/types'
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
// Output: the card of the goal, with its name, its progress and its content:
// twelve months, covers, one book, a list of books or boxes.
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
// Output: its card: the twelve months of a monthly goal, or the covers of a
// yearly one; then, when it applies, the books that cannot
// count for lack of a language, or the way to replace a deleted tag.
// Effects: none besides calling the handlers.
function CountCard({ goal, books, tags, year, today, onOpen, onEdit }: CardProps & { goal: CountGoal }) {
  const tag = tags.find((t) => t.id === goal.tagId)
  const name = countGoalName(goal, tag?.name)
  const { books: counted, months, withoutLanguage } = countProgress(goal, books, year, today)
  const monthly = goal.period === 'month'
  const tagDeleted = goal.tagId !== undefined && tag === undefined
  return (
    <Card aria-label={name}>
      <Head name={name} progress={tagDeleted ? undefined : monthly ? monthsSummary(months) : `${counted.length} sur ${goal.count}`} onEdit={onEdit} />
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
// Output: the box of one month: its name, « 1 sur 2 » once it has begun, a
// tick once the number is reached, and its covers. A month missed or before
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
  return (
    <Month $current={state === 'current'} $faded={state === 'before' || (state === 'past' && !reached)}>
      <MonthName>{monthName(month)}</MonthName>
      <MonthCount>
        {begun && `${books.length} sur ${count}`}
        {reached && <Icon name="check" />}
      </MonthCount>
      <Covers>
        {books.map((book) => (
          <li key={book.id}>
            <CoverButton book={book} size="band" onOpen={onOpen} />
          </li>
        ))}
      </Covers>
    </Month>
  )
}

// OneBookCard
// Inputs: goal, one book to read; the others, see GoalCard.
// Output: its card: the cover, « Lire » and the title, the author and the
// status, ticked by itself once the book is read; or the way to replace a
// deleted book.
// Effects: none besides calling the handlers.
function OneBookCard({ goal, books, onOpen, onEdit }: CardProps & { goal: BookGoal }) {
  const book = books.find((b) => b.id === goal.bookId)
  if (!book) {
    return (
      <Card aria-label="Lire un livre">
        <Head name="Lire un livre" onEdit={onEdit} />
        <Missing text="Le livre de cet objectif n’existe plus." action="Choisir un autre livre" onEdit={onEdit} />
      </Card>
    )
  }
  const status = STATUS_LABELS[book.status]
  return (
    <Card aria-label={`Lire ${book.title}`}>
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
    </Card>
  )
}

// ListCard
// Inputs: goal, a list of books; the others, see GoalCard.
// Output: its card: « 3 sur 5 », then each book, ticked by itself once it is
// read; or the way to choose others when all are deleted.
// Effects: none besides calling the handlers.
function ListCard({ goal, books, onOpen, onEdit }: CardProps & { goal: ListGoal }) {
  const listed = booksOfIds(goal.bookIds, books)
  return (
    <Card aria-label={goal.name}>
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
  onTick,
}: {
  goal: BoxesGoal
  onEdit: () => void
  onTick: (boxId: string, done: boolean) => void
}) {
  return (
    <Card aria-label={goal.name}>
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
    </Card>
  )
}

// Head
// Inputs: name, the name of the goal; progress, such as « 3 sur 5 »
// (optional); onEdit, called on the pencil.
// Output: the top of a card. Effects: none besides calling onEdit.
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

// CoverButton
// Inputs: book; size, see BookCover; onOpen, called with the book on a click.
// Output: its cover, as a button. Effects: none besides calling onOpen.
function CoverButton({
  book,
  size,
  onOpen,
}: {
  book: Book
  size: 'band' | 'preview'
  onOpen: (book: Book) => void
}) {
  return (
    <Cover type="button" title={book.title} aria-label={book.title} onClick={() => onOpen(book)}>
      <BookCover url={book.coverUrl} title={book.title} size={size} />
    </Cover>
  )
}

const Card = styled.section`
  padding: ${({ theme }) => theme.spacing.md};
  border: 1px solid ${({ theme }) => theme.line.soft};
  border-radius: ${({ theme }) => theme.radii.control};

  & p {
    margin: 0;
  }
`

const Header = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.md};
  margin-bottom: ${({ theme }) => theme.spacing.sm};

  & > h2 {
    ${serifTitle}
    flex: 1;
    min-width: 0;
    margin: 0;
    font-size: ${({ theme }) => theme.fontSizes.sectionTitle};
    overflow-wrap: anywhere;
  }

  & > span {
    color: ${({ theme }) => theme.text.muted};
  }
`

const Months = styled.ol`
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: ${({ theme }) => theme.spacing.sm};
  margin: 0;
  padding: 0;
  list-style: none;

  @media ${({ theme }) => theme.narrow.window} {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
`

const Month = styled.li<{ $current: boolean; $faded: boolean }>`
  min-width: 0;
  padding: ${({ theme }) => theme.spacing.sm};
  border: 1px solid ${({ theme, $current }) => ($current ? theme.line.strong : theme.line.soft)};
  border-radius: ${({ theme }) => theme.radii.sm};
  font-size: ${({ theme }) => theme.fontSizes.small};
  opacity: ${({ theme, $faded }) => ($faded ? theme.opacity.emptyMonth : 1)};
`

const MonthName = styled.div`
  overflow-wrap: anywhere;
`

// Keeps its height while it is empty, so that the covers of a row line up.
const MonthCount = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.xs};
  min-height: ${({ theme }) => theme.layout.checkboxSize};
  margin-bottom: ${({ theme }) => theme.spacing.xs};
  color: ${({ theme }) => theme.text.muted};
`

const Covers = styled.ul`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing.sm};
  margin: 0;
  padding: 0;
  list-style: none;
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
  padding: ${({ theme }) => theme.spacing.xs} 0;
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

  color: ${({ theme }) => theme.text.muted};
  font-size: ${({ theme }) => theme.fontSizes.small};
`
