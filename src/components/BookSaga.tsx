import { useId, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import styled from 'styled-components'
import type { SagaTargetState } from '../app/listReturn'
import { sagasPath } from '../app/routes'
import { formatVolume, parseVolume, sagaNames, sagaToPropose, volumeMessage, volumeOf } from '../domain/sagas'
import { stablePick } from '../domain/variety'
import type { Book, Saga } from '../domain/types'
import { capsLabel, serifTitle } from '../theme/mixins'
import { bookmark } from '../theme/whimsical/look'
import { Button, OutlineButton, TextButton } from './Button'
import { Field, Input } from './Field'
import { TornPaper } from './TornPaper'

// BookSaga
// Inputs: book, the book shown; sagas, all of them; onSave, called with the
// name of its saga (empty = none) and its number, which gives back a promise
// of true once they are saved; onRefuse, called when the saga guessed from the
// title is wrong.
// Output: on the page of a book, a small bookmark with the name of its saga,
// its number, « Voir la saga » (the Sagas view, at this saga) and « Modifier »,
// which puts a form in their place; or the saga guessed from the title, to
// confirm or refuse; or only « Ajouter à une saga ».
// Effects: navigation on « Voir la saga »; else none besides the handlers.
export function BookSaga({
  book,
  sagas,
  onSave,
  onRefuse,
}: {
  book: Book
  sagas: readonly Saga[]
  onSave: (name: string, volume: number | undefined) => Promise<boolean>
  onRefuse: () => void
}) {
  const [editing, setEditing] = useState(false)
  const saga = sagas.find((s) => s.id === book.sagaId)
  const guess = sagaToPropose(book)

  // save
  // In: a valid name and number. Out: nothing. Effects: calls onSave, then
  // closes the form if they were saved.
  async function save(name: string, volume: number | undefined) {
    if (await onSave(name, volume)) {
      setEditing(false)
    }
  }

  if (!saga && !guess && !editing) {
    return (
      <div>
        <TextButton type="button" onClick={() => setEditing(true)}>
          Ajouter à une saga
        </TextButton>
      </div>
    )
  }

  const name = saga?.name ?? guess?.name ?? book.title
  const target: SagaTargetState | undefined = saga && { sagaId: saga.id }
  const place = saga ? volumeOf(book.volume, saga.total) : volumeOf(guess?.volume, undefined)
  return (
    <Bookmark aria-label="Saga" $tilt={stablePick(name, bookmark.tilts)}>
      <TornPaper name={name} small />
      {editing ? (
        <BookSagaForm
          name={saga?.name ?? ''}
          volume={book.volume}
          names={sagaNames(sagas)}
          onSave={(newName, volume) => void save(newName, volume)}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <>
          <Caption>{saga ? 'Saga' : 'Saga à confirmer'}</Caption>
          <Name>{name}</Name>
          {place && <span>{place}</span>}
          {saga ? (
            <Actions>
              <Link to={sagasPath} state={target}>
                Voir la saga
              </Link>
              <TextButton type="button" aria-label="Modifier la saga du livre" onClick={() => setEditing(true)}>
                Modifier
              </TextButton>
            </Actions>
          ) : (
            guess && (
              <Actions>
                <Button type="button" onClick={() => void onSave(guess.name, guess.volume)}>
                  Confirmer
                </Button>
                <OutlineButton type="button" onClick={onRefuse}>
                  Refuser
                </OutlineButton>
              </Actions>
            )
          )}
        </>
      )}
    </Bookmark>
  )
}

// BookSagaForm
// Inputs: name and volume, the current ones; names, the sagas to suggest while
// typing; onSave, called with the trimmed name and the number when it is
// valid; onCancel.
// Output: the fields « Saga » and « Tome » (both may be empty), with a message
// if the number is wrong, « Enregistrer » and « Annuler ».
// Effects: none besides calling onSave and onCancel.
function BookSagaForm({
  name,
  volume,
  names,
  onSave,
  onCancel,
}: {
  name: string
  volume: number | undefined
  names: readonly string[]
  onSave: (name: string, volume: number | undefined) => void
  onCancel: () => void
}) {
  const id = useId()
  const [typedName, setTypedName] = useState(name)
  const [typedVolume, setTypedVolume] = useState(volume === undefined ? '' : formatVolume(volume))
  const [error, setError] = useState<string>()

  // handleSubmit
  // In: the submit event. Out: nothing. Effects: shows what is wrong, or calls onSave.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsed = parseVolume(typedVolume)
    setError(volumeMessage(typedVolume))
    if (parsed !== null) {
      onSave(typedName.trim(), parsed)
    }
  }

  return (
    <Form onSubmit={handleSubmit} noValidate>
      <Field label="Saga" htmlFor={`${id}-name`}>
        <Input
          id={`${id}-name`}
          list={`${id}-names`}
          autoComplete="off"
          value={typedName}
          onChange={(e) => setTypedName(e.target.value)}
          autoFocus
        />
      </Field>
      <Field label="Tome" htmlFor={`${id}-volume`}>
        <VolumeInput
          id={`${id}-volume`}
          inputMode="decimal"
          value={typedVolume}
          onChange={(e) => setTypedVolume(e.target.value)}
        />
      </Field>
      <datalist id={`${id}-names`}>
        {names.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
      {error && <ErrorText role="alert">{error}</ErrorText>}
      <Actions>
        <Button type="submit">Enregistrer</Button>
        <TextButton type="button" onClick={onCancel}>
          Annuler
        </TextButton>
      </Actions>
    </Form>
  )
}

const Bookmark = styled.section<{ $tilt: string }>`
  position: relative;
  isolation: isolate; /* the paper stays behind the content, above the page */
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.xs};
  margin: ${bookmark.smallMargin};
  padding: ${bookmark.smallPadding};
  transform: ${({ $tilt }) => $tilt};
`

const Caption = styled.span`
  ${capsLabel}
`

const Name = styled.span`
  ${serifTitle}
  font-size: ${({ theme }) => theme.fontSizes.sectionTitle};
  overflow-wrap: anywhere;
`

const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.sm};
  margin-top: ${({ theme }) => theme.spacing.xs};
`

const Form = styled.form`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.sm};

  & ${Input} {
    min-width: 0;
  }
`

const VolumeInput = styled(Input)`
  width: ${({ theme }) => theme.layout.sagaVolumeFieldWidth};
`

const ErrorText = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.text.error};
  font-size: ${({ theme }) => theme.fontSizes.small};
`
