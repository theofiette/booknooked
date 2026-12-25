import { useId, useState } from 'react'
import styled from 'styled-components'
import type { BookChanges } from '../domain/book'
import { areDatesInOrder, dateLabels, isDay } from '../domain/readingDates'
import type { Book } from '../domain/types'
import { Field, Input } from './Field'

// ReadingDateFields
// Inputs: book, the book shown; onSave, called with the changed date.
// Output: the start and the end of the reading, in two date fields named
// after the status (« Commencé le », « Fin prévue », « Terminé le »…).
// Nothing for a book not started yet.
// Effects: none besides calling onSave (the caller saves).
export function ReadingDateFields({ book, onSave }: { book: Book; onSave: (changes: BookChanges) => void }) {
  if (book.status === 'voulu' || book.status === 'a_lire') {
    return null
  }
  const labels = dateLabels(book.status)
  const { startDate, endDate } = book
  return (
    <Fields>
      <DateField
        label={labels.start}
        saved={startDate}
        accepts={(day) => areDatesInOrder({ startDate: day, endDate })}
        onSave={(day) => onSave({ startDate: day })}
      />
      <DateField
        label={labels.end}
        saved={endDate}
        accepts={(day) => areDatesInOrder({ startDate, endDate: day })}
        onSave={(day) => onSave({ endDate: day })}
      />
    </Fields>
  )
}

// DateField
// Inputs: label; saved, the saved day if any; accepts, tells whether a day
// fits with the other date; onSave, called with the new day, or undefined
// when the field is emptied.
// Output: the browser's own date field. While a year is being typed, the
// field goes through years such as 0202: only a real day is saved. A
// message shows when the end would come before the start. A day changed
// elsewhere (new status) replaces the text, but never while the field has the
// focus: each key can save a day, and the next key must still be typed.
// Effects: none besides calling onSave.
function DateField({
  label,
  saved,
  accepts,
  onSave,
}: {
  label: string
  saved: string | undefined
  accepts: (day: string) => boolean
  onSave: (day: string | undefined) => void
}) {
  const id = useId()
  const [text, setText] = useState(saved ?? '')
  const [seen, setSeen] = useState(saved) // the saved day last received
  const [focused, setFocused] = useState(false)
  if (saved !== seen) {
    setSeen(saved)
    if (!focused) {
      setText(saved ?? '')
    }
  }
  const outOfOrder = isDay(text) && !accepts(text)

  // change
  // In: the field's new text ('' while the date is incomplete).
  // Out: nothing. Effects: saves a complete, possible day.
  function change(value: string) {
    setText(value)
    if (isDay(value) && accepts(value)) {
      onSave(value)
    }
  }

  return (
    <Field label={label} htmlFor={id} error={outOfOrder ? 'La fin doit suivre le début.' : undefined}>
      <Input
        id={id}
        type="date"
        value={text}
        onChange={(e) => change(e.target.value)}
        // An empty text is only an erased date once the user leaves the
        // field: while typing, it may be a date still incomplete.
        onFocus={() => setFocused(true)}
        onBlur={(e) => {
          setFocused(false)
          if (e.target.value === '' && saved !== undefined && !e.target.validity.badInput) {
            onSave(undefined)
          }
        }}
      />
    </Field>
  )
}

const Fields = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing.sm} ${({ theme }) => theme.spacing.md};
`
