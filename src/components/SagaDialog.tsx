import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import styled from 'styled-components'
import type { SagaPick } from '../db/sagas'
import { DEFAULT_STATUS, publicationYear } from '../domain/book'
import { bookInputFromSource } from '../domain/bookForm'
import { findDuplicate } from '../domain/duplicates'
import { booksToOffer, checkSagaName, formatVolume, guessSaga, parseTotal, parseVolume, totalMessage } from '../domain/sagas'
import { isBookStatus, STATUS_LABELS } from '../domain/status'
import { BOOK_STATUSES, type Book, type BookStatus, type Saga } from '../domain/types'
import { searchBooksByText, type BookSearchResult } from '../services/googleBooks'
import { capsLabel, dialogWindow, serifTitle } from '../theme/mixins'
import { BookCover } from './BookCover'
import { Button, OutlineButton, TextButton } from './Button'
import { Field, Input, Select } from './Field'
import { Icon } from './Icon'
import { IconButton } from './IconButton'
import { NAME_MESSAGES } from './SagaForm'

const VOLUME_MESSAGE = 'Le tome doit être un nombre de 0 à 999, avec une décimale au plus.'

/** A book chosen for the saga: one of the library, or a new one with its status. */
type Chosen = { key: string; volume: string } & (
  | { book: Book; result?: undefined }
  | { result: BookSearchResult; status: BookStatus; book?: undefined }
)

/** Where the search stands; text is what was searched. */
type Search =
  | { kind: 'idle' }
  | { kind: 'loading' | 'error'; text: string }
  | { kind: 'done'; text: string; results: BookSearchResult[] }

// SagaDialog
// Inputs: target, the saga and the number of the missing volume clicked, or
// undefined to create a saga; books and sagas, all of them; onSave, called
// with the name, the number of volumes and the books chosen, which gives back
// a promise of true once they are saved; onCancel, called on « Annuler » or
// Échap.
// Output: a modal window. For a new saga, its name and its number of volumes;
// then the books chosen, each with its number (and its status if it is new),
// and one search, by title or author, in the library and on Google Books. For
// a missing volume, the name of the saga is searched when the window opens,
// and the first book chosen takes the number of the volume.
// Effects: network (Google Books search, 20 books at most; cancelled on
// close). Nothing is saved before « Créer » or « Enregistrer ».
export function SagaDialog({
  target,
  books,
  sagas,
  onSave,
  onCancel,
}: {
  target?: { saga: Saga; volume: number }
  books: readonly Book[]
  sagas: readonly Saga[]
  onSave: (values: Pick<Saga, 'name' | 'total'>, picks: readonly SagaPick[]) => Promise<boolean>
  onCancel: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const pending = useRef<AbortController | null>(null)
  const id = useId()
  const [name, setName] = useState('')
  const [total, setTotal] = useState('')
  const [chosen, setChosen] = useState<readonly Chosen[]>([])
  const [text, setText] = useState(target?.saga.name ?? '')
  const [search, setSearch] = useState<Search>(target ? { kind: 'loading', text: target.saga.name } : { kind: 'idle' })
  const [checked, setChecked] = useState(false) // errors show from the first try
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)

  // load
  // In: the text to search. Out: nothing.
  // Effects: network; cancels the previous search; shows the answer.
  const load = useCallback((searched: string) => {
    pending.current?.abort()
    const controller = new AbortController()
    pending.current = controller
    searchBooksByText(searched, { signal: controller.signal }).then(
      ({ results }) => {
        if (!controller.signal.aborted) {
          setSearch({ kind: 'done', text: searched, results })
        }
      },
      () => {
        if (!controller.signal.aborted) {
          setSearch({ kind: 'error', text: searched })
        }
      },
    )
  }, [])

  // Opens the window as a modal when it appears: the browser then keeps the
  // focus inside it and closes it on Échap.
  useEffect(() => {
    if (dialog.current && !dialog.current.open) {
      dialog.current.showModal()
    }
  }, [])

  // Searches the saga of a missing volume, and cancels a running search when
  // the window closes.
  const firstText = target?.saga.name
  useEffect(() => {
    if (firstText !== undefined) {
      load(firstText)
    }
    return () => pending.current?.abort()
  }, [firstText, load])

  // runSearch
  // In: the submit event. Out: nothing. Effects: network, if a text is typed.
  function runSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (text.trim() !== '') {
      setSearch({ kind: 'loading', text })
      load(text)
    }
  }

  // firstVolume
  // In: the title of a book just chosen, and its number if it has one. Out: the
  // number to start with, as text: the missing volume for the first book, else
  // its own, else the one read in its title. Effects: none.
  function firstVolume(title: string, own?: number): string {
    const missing = chosen.length === 0 ? target?.volume : undefined
    const volume = missing ?? own ?? guessSaga(title)?.volume
    return volume === undefined ? '' : formatVolume(volume)
  }

  // change
  // In: the key of a chosen book and what changes. Out: nothing.
  // Effects: updates the list.
  function change(key: string, changes: { volume: string } | { status: BookStatus }) {
    setChosen((list) => list.map((c) => (c.key === key ? { ...c, ...changes } : c)))
  }

  const nameProblem = target ? undefined : checkSagaName(name, sagas)
  const parsedTotal = parseTotal(total)
  const wrongTotal = totalMessage(
    total,
    chosen.map((c) => parseVolume(c.volume) ?? undefined),
  )

  // handleSubmit
  // In: the submit event. Out: nothing.
  // Effects: shows what is wrong, or calls onSave; shows a message if it fails.
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setChecked(true)
    const picks: SagaPick[] = []
    for (const c of chosen) {
      const volume = parseVolume(c.volume)
      if (volume === null) {
        return
      }
      picks.push(c.book ? { bookId: c.book.id, volume } : { input: bookInputFromSource(c.result, c.status), volume })
    }
    if (nameProblem !== undefined || wrongTotal !== undefined || parsedTotal === null) {
      return
    }
    setSaving(true)
    setFailed(false)
    if (!(await onSave({ name: name.trim(), total: parsedTotal }, picks))) {
      setFailed(true)
      setSaving(false)
    }
  }

  const results = search.kind === 'done' ? search.results : []
  const chosenIds = new Set(chosen.map((c) => c.book?.id))
  const chosenResults = chosen.flatMap((c) => (c.result ? [c.result] : []))
  const offered = search.kind === 'idle' ? [] : booksToOffer(books, search.text, results)
  const owned = offered.filter((b) => !chosenIds.has(b.id))
  const fresh = results.filter((r) => !findDuplicate(r, books) && !findDuplicate(r, chosenResults))
  const nothing = search.kind === 'done' && offered.length === 0 && results.length === 0

  // details
  // In: a book of the library. Out: its authors, its status and its saga, if
  // any, on one line. Effects: none.
  function details(book: Book): string {
    const saga = sagas.find((s) => s.id === book.sagaId)?.name
    return [authorsOf(book), STATUS_LABELS[book.status], saga].filter(Boolean).join(' · ')
  }

  return (
    <Dialog ref={dialog} aria-labelledby={`${id}-title`} onClose={onCancel}>
      <Content>
        <Title id={`${id}-title`}>{target?.saga.name ?? 'Nouvelle saga'}</Title>
        <Body>
          <Fields id={`${id}-form`} onSubmit={(e) => void handleSubmit(e)} noValidate>
            {!target && (
              <>
                <Field
                  label="Saga"
                  htmlFor={`${id}-name`}
                  error={checked && nameProblem ? NAME_MESSAGES[nameProblem] : undefined}
                >
                  <Input id={`${id}-name`} value={name} onChange={(e) => setName(e.target.value)} autoFocus />
                </Field>
                <Field
                  label="Nombre de tomes"
                  htmlFor={`${id}-total`}
                  error={checked ? wrongTotal : undefined}
                >
                  <Input
                    id={`${id}-total`}
                    inputMode="numeric"
                    value={total}
                    onChange={(e) => setTotal(e.target.value)}
                  />
                </Field>
              </>
            )}
          </Fields>
          <Heading>Livres de la saga</Heading>
          {chosen.length > 0 && (
            <List>
              {chosen.map((c) => {
                const { title, coverUrl } = c.book ?? c.result
                return (
                  <Line
                    key={c.key}
                    title={title}
                    coverUrl={coverUrl}
                    text={c.book ? details(c.book) : `${authorsOf(c.result)} · Nouveau`}
                    error={checked && parseVolume(c.volume) === null ? VOLUME_MESSAGE : undefined}
                  >
                    {c.result && (
                      <Select
                        aria-label={`Statut de ${title}`}
                        value={c.status}
                        onChange={(e) => {
                          if (isBookStatus(e.target.value)) {
                            change(c.key, { status: e.target.value })
                          }
                        }}
                      >
                        {BOOK_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {STATUS_LABELS[s]}
                          </option>
                        ))}
                      </Select>
                    )}
                    <VolumeLabel>
                      Tome
                      <Input
                        aria-label={`Tome de ${title}`}
                        inputMode="decimal"
                        value={c.volume}
                        onChange={(e) => change(c.key, { volume: e.target.value })}
                      />
                    </VolumeLabel>
                    <IconButton
                      type="button"
                      aria-label={`Retirer ${title}`}
                      onClick={() => setChosen((list) => list.filter((other) => other.key !== c.key))}
                    >
                      <Icon name="remove" />
                    </IconButton>
                  </Line>
                )
              })}
            </List>
          )}
          <SearchForm onSubmit={runSearch}>
            <Input
              type="search"
              aria-label="Titre ou auteur"
              placeholder="Titre ou auteur"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <OutlineButton type="submit">Rechercher</OutlineButton>
          </SearchForm>
          {owned.length > 0 && (
            <>
              <Heading>Dans Mes livres</Heading>
              <List>
                {owned.map((book) => (
                  <Line key={book.id} title={book.title} coverUrl={book.coverUrl} text={details(book)}>
                    <TextButton
                      type="button"
                      aria-label={`Ajouter ${book.title}`}
                      onClick={() =>
                        setChosen([...chosen, { key: book.id, book, volume: firstVolume(book.title, book.volume) }])
                      }
                    >
                      <Icon name="add" /> Ajouter
                    </TextButton>
                  </Line>
                ))}
              </List>
            </>
          )}
          {search.kind === 'loading' && <Message role="status">Recherche en cours…</Message>}
          {search.kind === 'error' && (
            <Message role="alert">
              La recherche Google Books n’a pas abouti (pas de réseau ou service indisponible).
            </Message>
          )}
          {nothing && <Message role="status">Aucun livre trouvé. Essayer avec d’autres mots.</Message>}
          {fresh.length > 0 && (
            <>
              <Heading>Nouveaux livres</Heading>
              <List>
                {fresh.map((result) => (
                  <Line
                    key={result.googleBooksId}
                    title={result.title}
                    coverUrl={result.coverUrl}
                    text={[authorsOf(result), publicationYear(result.publishedDate)].filter(Boolean).join(' · ')}
                  >
                    <TextButton
                      type="button"
                      aria-label={`Ajouter ${result.title}`}
                      onClick={() =>
                        setChosen([
                          ...chosen,
                          {
                            key: result.googleBooksId,
                            result,
                            status: DEFAULT_STATUS,
                            volume: firstVolume(result.title),
                          },
                        ])
                      }
                    >
                      <Icon name="add" /> Ajouter
                    </TextButton>
                  </Line>
                ))}
              </List>
            </>
          )}
        </Body>
        {failed && <ErrorText role="alert">La modification a échoué. Réessayer.</ErrorText>}
        <Actions>
          <TextButton type="button" onClick={onCancel}>
            Annuler
          </TextButton>
          <Button type="submit" form={`${id}-form`} disabled={saving || (target !== undefined && chosen.length === 0)}>
            {target ? 'Enregistrer' : 'Créer'}
          </Button>
        </Actions>
      </Content>
    </Dialog>
  )
}

/** Writes the authors of a book. In: the book. Out: their names, or « Auteur
 * inconnu ». Effects: none. */
function authorsOf({ authors }: { authors: readonly string[] }): string {
  return authors.join(', ') || 'Auteur inconnu'
}

// Line
// Inputs: title and coverUrl of a book; text, shown under the title; error, a
// message under it (optional); children, the controls on the right.
// Output: one book of the window. Effects: none.
function Line({
  title,
  coverUrl,
  text,
  error,
  children,
}: {
  title: string
  coverUrl?: string
  text: string
  error?: string
  children: ReactNode
}) {
  return (
    <Item>
      <BookCover url={coverUrl} title={title} size="band" />
      <Text>
        <BookTitle>{title}</BookTitle>
        <Muted>{text}</Muted>
        {error && <ErrorText role="alert">{error}</ErrorText>}
      </Text>
      {children}
    </Item>
  )
}

const Dialog = styled.dialog`
  ${dialogWindow}
  max-width: ${({ theme }) => theme.layout.modalMaxWidth};
`

// The title and the buttons stay in sight; what is between them scrolls.
const Content = styled.div`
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
  font-size: ${({ theme }) => theme.fontSizes.sectionTitle};
  overflow-wrap: anywhere;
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

const Fields = styled.form`
  display: grid;
  grid-template-columns: minmax(0, 1fr) ${({ theme }) => theme.layout.sagaTotalColumn};
  gap: ${({ theme }) => theme.spacing.md};

  &:empty {
    display: none;
  }

  & ${Input} {
    min-width: 0;
  }
`

const Heading = styled.h3`
  ${capsLabel}
  margin: 0;
`

const List = styled.ul`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.sm};
  margin: 0;
  padding: 0;
  list-style: none;
`

const Item = styled.li`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.md};

  /* The controls keep their size; the text takes the rest. */
  & > * {
    flex-shrink: 0;
  }
`

const Text = styled.span`
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  min-width: 0;
  overflow-wrap: anywhere;
`

const BookTitle = styled.span`
  font-weight: ${({ theme }) => theme.fontWeights.bold};
`

const Muted = styled.span`
  color: ${({ theme }) => theme.text.muted};
`

const VolumeLabel = styled.label`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.sm};

  & ${Input} {
    width: ${({ theme }) => theme.layout.sagaVolumeFieldWidth};
  }
`

const SearchForm = styled.form`
  display: flex;
  gap: ${({ theme }) => theme.spacing.md};

  & ${Input} {
    flex: 1;
    min-width: 0;
  }
`

const Message = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.text.muted};
`

const ErrorText = styled.span`
  color: ${({ theme }) => theme.text.error};
`

const Actions = styled.div`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: ${({ theme }) => theme.spacing.md};
`
