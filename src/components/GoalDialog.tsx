import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import styled from 'styled-components'
import { emptyFilters, matchesFilters } from '../domain/bookList'
import { booksOfIds, countGoalName, MAX_COUNT, parseGoalCount, type GoalInput } from '../domain/goals'
import { languageChoices, languageName } from '../domain/languages'
import type { Book, Goal, GoalBox, GoalPeriod, Tag } from '../domain/types'
import { kindPapers } from '../theme/quilt/look'
import { capsLabel, dialogWindow, serifTitle } from '../theme/mixins'
import { BookCover } from './BookCover'
import { Button, TextButton } from './Button'
import { Field, Input, Select } from './Field'
import { GoalTick } from './GoalTick'
import { Icon } from './Icon'
import { IconButton } from './IconButton'

/** Kinds of goals, as the form names them. */
type Kind = 'count' | 'book' | 'list' | 'boxes'

const KINDS: readonly { kind: Kind; label: string }[] = [
  { kind: 'count', label: 'Un nombre de livres' },
  { kind: 'book', label: 'Un livre' },
  { kind: 'list', label: 'Une liste de livres' },
  { kind: 'boxes', label: 'Des cases à cocher' },
]

// GoalDialog
// Inputs: goal, the goal to change, or undefined for a new one; books and
// tags, all of them; onSave, called with the values, which gives back a promise
// of true once they are saved; onDelete, called on « Supprimer l’objectif »;
// onCancel, called on « Annuler » or Échap.
// Output: a modal window. For a new goal, four papers to choose its kind; then
// its fields: a number, a period and the books that count; one book or
// several, searched in the library; or boxes with a text. The kind of an
// existing goal cannot change.
// Effects: none besides calling the handlers.
export function GoalDialog({
  goal,
  books,
  tags,
  onSave,
  onDelete,
  onCancel,
}: {
  goal?: Goal
  books: readonly Book[]
  tags: readonly Tag[]
  onSave: (input: GoalInput) => Promise<boolean>
  onDelete: () => void
  onCancel: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const id = useId()
  const [kind, setKind] = useState<Kind>(goal?.kind ?? 'count')
  const counted = goal?.kind === undefined ? goal : undefined
  const [count, setCount] = useState(String(counted?.count ?? 1))
  const [period, setPeriod] = useState<GoalPeriod>(counted?.period ?? 'month')
  const [scope, setScope] = useState(() => scopeOf(counted, tags))
  const [name, setName] = useState(goal?.kind === 'list' || goal?.kind === 'boxes' ? goal.name : '')
  const [bookIds, setBookIds] = useState<readonly string[]>(() => firstBookIds(goal, books))
  const [boxes, setBoxes] = useState<readonly GoalBox[]>(() => (goal?.kind === 'boxes' ? goal.boxes : [newBox()]))
  const [checked, setChecked] = useState(false) // errors show from the first try
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)

  // Opens the window as a modal when it appears: the browser then keeps the
  // focus inside it and closes it on Échap.
  useEffect(() => {
    if (dialog.current && !dialog.current.open) {
      dialog.current.showModal()
    }
  }, [])

  const parsedCount = parseGoalCount(count)
  const filled = boxes.filter((b) => b.text.trim() !== '')
  const countError = parsedCount === null ? `Le nombre de livres doit être compris entre 1 et ${MAX_COUNT}.` : undefined
  const nameError = name.trim() === '' ? 'Le nom est vide.' : undefined
  const booksError = bookIds.length === 0 ? (kind === 'book' ? 'Choisir un livre.' : 'Choisir au moins un livre.') : undefined
  const boxesError = filled.length === 0 ? 'Écrire au moins une case.' : undefined

  // values
  // In: nothing. Out: the values typed, or undefined if one is wrong. Effects: none.
  function values(): GoalInput | undefined {
    const [bookId] = bookIds
    if (kind === 'count') {
      return parsedCount === null ? undefined : { count: parsedCount, period, ...parseScope(scope) }
    }
    if (kind === 'book') {
      return bookId === undefined ? undefined : { kind, bookId }
    }
    if (nameError) {
      return undefined
    }
    if (kind === 'list') {
      return booksError ? undefined : { kind, name, bookIds: [...bookIds] }
    }
    return boxesError ? undefined : { kind, name, boxes: filled }
  }

  // handleSubmit
  // In: the submit event. Out: nothing.
  // Effects: shows what is wrong, or calls onSave; shows a message if it fails.
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setChecked(true)
    const input = values()
    if (!input) {
      return
    }
    setSaving(true)
    setFailed(false)
    if (!(await onSave(input))) {
      setFailed(true)
      setSaving(false)
    }
  }

  // chooseKind
  // In: a kind. Out: nothing. Effects: shows its fields; keeps one book at
  // most for a goal of one book, and hides the errors of the last kind.
  function chooseKind(next: Kind) {
    setKind(next)
    setChecked(false)
    if (next === 'book') {
      setBookIds(bookIds.slice(0, 1))
    }
  }

  const tagName = tags.find((t) => `tag:${t.id}` === scope)?.name
  return (
    <Dialog ref={dialog} aria-labelledby={`${id}-title`} onClose={onCancel}>
      <Content onSubmit={(e) => void handleSubmit(e)} noValidate>
        <Title id={`${id}-title`}>{goal ? 'Modifier l’objectif' : 'Nouvel objectif'}</Title>
        <Body>
          {!goal && (
            <Kinds role="radiogroup" aria-label="Type d’objectif">
              {KINDS.map((k, i) => (
                <KindPaper key={k.kind} $kind={k.kind} $tilt={kindPapers.tilts[i] ?? 'none'}>
                  <input
                    type="radio"
                    name={`${id}-kind`}
                    checked={kind === k.kind}
                    onChange={() => chooseKind(k.kind)}
                  />
                  <KindDrawing kind={k.kind} />
                  {k.label}
                </KindPaper>
              ))}
            </Kinds>
          )}
          {kind === 'count' && (
            <>
              <CountFields>
                <Field label="Nombre de livres" htmlFor={`${id}-count`} error={checked ? countError : undefined}>
                  <Input id={`${id}-count`} inputMode="numeric" value={count} onChange={(e) => setCount(e.target.value)} />
                </Field>
                <Field label="Période" htmlFor={`${id}-period`}>
                  <Select
                    id={`${id}-period`}
                    value={period}
                    onChange={(e) => setPeriod(e.target.value === 'year' ? 'year' : 'month')}
                  >
                    <option value="month">Par mois</option>
                    <option value="year">Par an</option>
                  </Select>
                </Field>
                <Field label="Livres comptés" htmlFor={`${id}-scope`}>
                  <Select id={`${id}-scope`} value={scope} onChange={(e) => setScope(e.target.value)}>
                    <option value="">Tous les livres</option>
                    <optgroup label="Langue">
                      {scopeLanguages(books, counted?.language).map((l) => (
                        <option key={l.key} value={`language:${l.key}`}>
                          {`En ${l.name}`}
                        </option>
                      ))}
                    </optgroup>
                    {tags.length > 0 && (
                      <optgroup label="Tag">
                        {tags.map((t) => (
                          <option key={t.id} value={`tag:${t.id}`}>
                            {t.name}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </Select>
                </Field>
              </CountFields>
              {parsedCount !== null && (
                <Preview>{countGoalName({ count: parsedCount, period, ...parseScope(scope) }, tagName)}</Preview>
              )}
            </>
          )}
          {(kind === 'list' || kind === 'boxes') && (
            <Field label="Nom de l’objectif" htmlFor={`${id}-name`} error={checked ? nameError : undefined}>
              <Input id={`${id}-name`} value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
          )}
          {(kind === 'book' || kind === 'list') && (
            <BookPicker
              label={kind === 'book' ? 'Livre' : 'Livres'}
              books={books}
              chosen={bookIds}
              error={checked ? booksError : undefined}
              onChange={(ids) => setBookIds(kind === 'book' ? ids.slice(-1) : ids)}
            />
          )}
          {kind === 'boxes' && <BoxesField boxes={boxes} error={checked ? boxesError : undefined} onChange={setBoxes} />}
        </Body>
        {failed && <ErrorText role="alert">La modification a échoué. Réessayer.</ErrorText>}
        <Actions>
          {goal && (
            <DeleteButton type="button" onClick={onDelete}>
              Supprimer l’objectif
            </DeleteButton>
          )}
          <TextButton type="button" onClick={onCancel}>
            Annuler
          </TextButton>
          <Button type="submit" disabled={saving}>
            {goal ? 'Enregistrer' : 'Ajouter'}
          </Button>
        </Actions>
      </Content>
    </Dialog>
  )
}

/** Writes which books count as the value of the menu. In: the goal (may be
 * missing) and every tag. Out: 'language:en', 'tag:…', or '' for any book; also
 * '' when the tag was deleted. Effects: none. */
function scopeOf(goal: { language?: string; tagId?: string } | undefined, tags: readonly Tag[]): string {
  if (goal?.language !== undefined) {
    return `language:${goal.language}`
  }
  return tags.some((t) => t.id === goal?.tagId) ? `tag:${goal?.tagId ?? ''}` : ''
}

/** Reads the value of the menu. In: see scopeOf. Out: the language or the tag;
 * nothing for any book. Effects: none. */
function parseScope(scope: string): { language?: string; tagId?: string } {
  const at = scope.indexOf(':')
  const value = scope.slice(at + 1)
  if (at < 0) {
    return {}
  }
  return scope.startsWith('tag:') ? { tagId: value } : { language: value }
}

/** Lists the languages of the menu. In: every book and the language of the
 * goal, offered even if no book has it any more. Out: see languageChoices.
 * Effects: none. */
function scopeLanguages(books: readonly Book[], current: string | undefined): { key: string; name: string }[] {
  const choices = languageChoices(books)
  return current === undefined || choices.some((c) => c.key === current)
    ? choices
    : [...choices, { key: current, name: languageName(current) }]
}

/** Finds the books chosen when the window opens. In: the goal and every book.
 * Out: their ids, without the deleted books. Effects: none. */
function firstBookIds(goal: Goal | undefined, books: readonly Book[]): string[] {
  const ids = goal?.kind === 'list' ? goal.bookIds : goal?.kind === 'book' ? [goal.bookId] : []
  return booksOfIds(ids, books).map((b) => b.id)
}

/** Makes an empty box. In: nothing. Out: the box, with a new id. Effects: none. */
function newBox(): GoalBox {
  return { id: crypto.randomUUID(), text: '', done: false }
}

// KindDrawing
// Inputs: kind. Output: the small drawing of its paper. Effects: none.
function KindDrawing({ kind }: { kind: Kind }) {
  return (
    <Drawing aria-hidden="true">
      {kind === 'count' && <strong>12</strong>}
      {kind === 'book' && <Spine $color={kindPapers.bookColors[2]} />}
      {kind === 'list' && kindPapers.bookColors.map((color) => <Spine key={color} $color={color} />)}
      {kind === 'boxes' && (
        <>
          <GoalTick done label="" />
          <GoalTick done={false} label="" />
        </>
      )}
    </Drawing>
  )
}

// BookPicker
// Inputs: label, the name of the field; books, all of them; chosen, the ids
// already chosen; error, a message (optional); onChange, called with the new ids.
// Output: a search, by title or author, in the library; the books found, each
// with « Ajouter »; then the books chosen, each with a cross.
// Effects: none besides calling onChange.
function BookPicker({
  label,
  books,
  chosen,
  error,
  onChange,
}: {
  label: string
  books: readonly Book[]
  chosen: readonly string[]
  error?: string
  onChange: (ids: string[]) => void
}) {
  const id = useId()
  const [search, setSearch] = useState('')
  const matching = search.trim() === '' ? [] : books.filter((b) => matchesFilters(b, { ...emptyFilters(), search }))
  const found = matching
    .filter((b) => !chosen.includes(b.id))
    .sort((a, b) => a.title.localeCompare(b.title, 'fr'))
  return (
    <>
      <Field label={label} htmlFor={id} error={error}>
        <Input
          id={id}
          type="search"
          placeholder="Titre ou auteur"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => {
            // Entrée must not save the goal while a book is being searched.
            if (e.key === 'Enter') {
              e.preventDefault()
            }
          }}
        />
      </Field>
      {search.trim() !== '' && matching.length === 0 && (
        <Message role="status">Aucun livre de Mes livres ne correspond à cette recherche.</Message>
      )}
      {found.length > 0 && (
        <Found>
          {found.map((book) => (
            <Line key={book.id}>
              <BookCover url={book.coverUrl} title={book.title} size="row" />
              <span>{titleAndAuthor(book)}</span>
              <TextButton
                type="button"
                aria-label={`Ajouter ${book.title}`}
                onClick={() => {
                  onChange([...chosen, book.id])
                  setSearch('')
                }}
              >
                <Icon name="add" /> Ajouter
              </TextButton>
            </Line>
          ))}
        </Found>
      )}
      {chosen.length > 0 && (
        <List>
          {booksOfIds(chosen, books).map((book) => (
            <Line key={book.id}>
              <BookCover url={book.coverUrl} title={book.title} size="row" />
              <span>{titleAndAuthor(book)}</span>
              <IconButton
                type="button"
                aria-label={`Retirer ${book.title}`}
                onClick={() => onChange(chosen.filter((other) => other !== book.id))}
              >
                <Icon name="remove" />
              </IconButton>
            </Line>
          ))}
        </List>
      )}
    </>
  )
}

/** Writes a book on one line. In: the book. Out: « Emma · Jane Austen ». Effects: none. */
function titleAndAuthor(book: Book): string {
  return [book.title, book.authors.join(', ')].filter(Boolean).join(' · ')
}

// BoxesField
// Inputs: boxes, those typed; error, a message (optional); onChange, called
// with the new list.
// Output: one text field per box, each with a cross, then « Ajouter une case ».
// Entrée adds a box below. An empty box is not saved.
// Effects: moves the focus to a new box; calls onChange.
function BoxesField({
  boxes,
  error,
  onChange,
}: {
  boxes: readonly GoalBox[]
  error?: string
  onChange: (boxes: readonly GoalBox[]) => void
}) {
  const [added, setAdded] = useState<string>() // takes the focus when it appears

  // addAfter
  // In: a position in the list. Out: nothing. Effects: adds an empty box after
  // it, which takes the focus.
  function addAfter(index: number) {
    const box = newBox()
    setAdded(box.id)
    onChange([...boxes.slice(0, index + 1), box, ...boxes.slice(index + 1)])
  }

  return (
    <Group role="group" aria-label="Cases">
      <GroupLabel aria-hidden="true">Cases</GroupLabel>
      <List>
        {boxes.map((box, i) => (
          <Line key={box.id}>
            <Input
              aria-label={`Case ${i + 1}`}
              autoFocus={box.id === added}
              value={box.text}
              onChange={(e) => onChange(boxes.map((b) => (b.id === box.id ? { ...b, text: e.target.value } : b)))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addAfter(i)
                }
              }}
            />
            <IconButton
              type="button"
              aria-label={`Retirer la case ${i + 1}`}
              onClick={() => onChange(boxes.filter((b) => b.id !== box.id))}
            >
              <Icon name="remove" />
            </IconButton>
          </Line>
        ))}
      </List>
      {error && <ErrorText role="alert">{error}</ErrorText>}
      <TextButton type="button" onClick={() => addAfter(boxes.length - 1)}>
        <Icon name="add" /> Ajouter une case
      </TextButton>
    </Group>
  )
}

const Dialog = styled.dialog`
  ${dialogWindow}
  max-width: ${({ theme }) => theme.layout.modalMaxWidth};
`

// The title and the buttons stay in sight; what is between them scrolls.
const Content = styled.form`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.md};
  max-height: ${({ theme }) => theme.layout.sagaDialogMaxHeight};
  padding: ${({ theme }) => theme.spacing.lg} 0;

  & > * {
    margin: 0;
    padding: 0 ${({ theme }) => theme.spacing.lg};
  }
`

const Title = styled.h2`
  ${serifTitle}
  font-size: ${({ theme }) => theme.fontSizes.bookTitle};
`

const Body = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.md};
  min-height: 0;
  overflow-y: auto;

  /* Nothing shrinks to fit: the content scrolls. */
  & > * {
    flex-shrink: 0;
  }
`

const Kinds = styled.div`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: ${kindPapers.gap};
  padding: ${({ theme }) => theme.spacing.sm} 0;
`

const KindPaper = styled.label<{ $kind: Kind; $tilt: string }>`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  min-height: ${kindPapers.minHeight};
  padding: ${kindPapers.padding};
  background: ${({ theme, $kind }) =>
    ({
      count: `${theme.paper.prints.grid}, ${theme.paper.colorOf.grid}`,
      book: theme.paper.kraft,
      list: `${theme.paper.prints.ruled}, ${theme.paper.colorOf.ruled}`,
      boxes: theme.paper.colors.pink,
    })[$kind]};
  background-size: ${({ theme, $kind }) => ($kind === 'count' ? theme.paper.gridSize : 'auto')};
  box-shadow: ${kindPapers.shadow};
  font-size: ${({ theme }) => theme.fontSizes.small};
  text-align: center;
  transform: ${({ $tilt }) => $tilt};
  cursor: pointer;

  /* The real radio button covers the paper, invisible. */
  & > input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }

  &:has(:checked) {
    box-shadow: ${kindPapers.shadow}, 0 0 0 ${kindPapers.outline} ${({ theme }) => theme.line.strong};
  }

  &:has(:focus-visible) {
    outline: ${({ theme }) => theme.layout.focusWidth} solid ${({ theme }) => theme.text.main};
    outline-offset: calc(${kindPapers.outline} + ${({ theme }) => theme.layout.focusOffset});
  }
`

const Drawing = styled.span`
  display: flex;
  align-items: center;
  gap: ${kindPapers.drawingGap};
  height: ${kindPapers.drawingHeight};

  & > strong {
    ${serifTitle}
    font-size: ${kindPapers.numberSize};
  }
`

/** A plain cover. */
const Spine = styled.span<{ $color: string }>`
  width: ${kindPapers.bookWidth};
  aspect-ratio: ${({ theme }) => theme.layout.coverAspectRatio};
  border-radius: ${({ theme }) => theme.radii.cover};
  background: ${({ theme, $color }) => `${theme.coverSpine} 0 0 / ${theme.layout.coverThumbSpineWidth} 100% no-repeat, ${$color}`};
`

const CountFields = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  align-items: start;
  gap: ${({ theme }) => theme.spacing.md};

  & ${Input}, & ${Select} {
    width: 100%;
    min-width: 0;
    box-sizing: border-box;
  }
`

const Preview = styled.p`
  ${serifTitle}
  margin: 0;
  font-size: ${({ theme }) => theme.fontSizes.sectionTitle};
  overflow-wrap: anywhere;
`

const List = styled.ul`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.sm};
  margin: 0;
  padding: 0;
  list-style: none;
`

const Found = styled(List)`
  padding: ${({ theme }) => theme.spacing.sm};
  border-radius: ${({ theme }) => theme.radii.control};
  background: ${({ theme }) => theme.surface.dropZone};
`

const Line = styled.li`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.md};

  /* The controls keep their size; the text takes the rest. */
  & > * {
    flex-shrink: 0;
  }

  & > span:nth-child(2),
  & > ${Input} {
    flex: 1 1 0;
    min-width: 0;
    overflow-wrap: anywhere;
  }
`

const Group = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: ${({ theme }) => theme.spacing.sm};

  & > ${List} {
    align-self: stretch;
  }
`

const GroupLabel = styled.span`
  ${capsLabel}
`

const Message = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.text.muted};
`

const ErrorText = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.text.error};
  font-size: ${({ theme }) => theme.fontSizes.small};
`

const Actions = styled.div`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: ${({ theme }) => theme.spacing.md};
`

const DeleteButton = styled(TextButton)`
  margin-right: auto;
`
