import { useId, useState } from 'react'
import styled from 'styled-components'
import type { BookChanges } from '../domain/book'
import { areDatesInOrder, dateLabels, dayOf, isDay, isEndPossible, LATE_END, type ReadingDates } from '../domain/readingDates'
import type { Book } from '../domain/types'
import { Field, Input } from './Field'

const OUT_OF_ORDER = 'La fin doit suivre le début.'

// ReadingDateFields
// Inputs: book, the book shown; onSave, called with the changed dates.
// Output: the start and the end of the reading, in two date fields named
// after the status (« Début prévu », « Commencé le », « Terminé le »…).
// Nothing for a book to buy. A day typed before the other one is corrected
// waits, with a message, and both are saved once they are in order. So does an
// end still to come, for a book read.
// Effects: none besides calling onSave (the caller saves).
export function ReadingDateFields({ book, onSave }: { book: Book; onSave: (changes: BookChanges) => void }) {
  const { startDate, endDate } = book
  const [typed, setTyped] = useState<ReadingDates>({}) // days typed, until the saved ones change
  const [seen, setSeen] = useState({ startDate, endDate }) // the saved days last received
  if (startDate !== seen.startDate || endDate !== seen.endDate) {
    setSeen({ startDate, endDate })
    setTyped({})
  }
  if (book.status === 'voulu') {
    return null
  }
  const labels = dateLabels(book.status)
  const shown = { startDate, endDate, ...typed }
  const inOrder = areDatesInOrder(shown)
  const possible = isEndPossible(book.status, typed.endDate, dayOf(new Date()))

  // change
  // In: the field, 'startDate' or 'endDate', and its new day, undefined once
  // emptied. Out: nothing. Effects: saves it, with the other day if it was
  // waiting, when both are in order.
  function change(changes: ReadingDates) {
    const next = { ...typed, ...changes }
    setTyped(next)
    const inTime = isEndPossible(book.status, next.endDate, dayOf(new Date()))
    if (inTime && areDatesInOrder({ startDate, endDate, ...next })) {
      onSave(next)
    }
  }

  return (
    <Fields>
      <DateField
        label={labels.start}
        day={shown.startDate}
        error={!inOrder && 'startDate' in typed ? OUT_OF_ORDER : undefined}
        onChange={(day) => change({ startDate: day })}
      />
      <DateField
        label={labels.end}
        day={shown.endDate}
        error={!possible ? LATE_END : !inOrder && 'endDate' in typed ? OUT_OF_ORDER : undefined}
        onChange={(day) => change({ endDate: day })}
      />
    </Fields>
  )
}

// DateField
// Inputs: label; day, the day to show if any; error, what is wrong with it, if
// anything; onChange, called with the new day, or
// undefined when the field is emptied.
// Output: the browser's own date field. While a year is being typed, the
// field goes through years such as 0202: only a real day is given. A day changed
// elsewhere (new status) replaces the text, but never while the field has the
// focus: each key can save a day, and the next key must still be typed.
// Effects: none besides calling onChange.
function DateField({
  label,
  day,
  error,
  onChange,
}: {
  label: string
  day: string | undefined
  error: string | undefined
  onChange: (day: string | undefined) => void
}) {
  const id = useId()
  const [text, setText] = useState(day ?? '')
  const [seen, setSeen] = useState(day) // the day last received
  const [focused, setFocused] = useState(false)
  if (day !== seen) {
    setSeen(day)
    if (!focused) {
      setText(day ?? '')
    }
  }

  // change
  // In: the field's new text ('' while the date is incomplete).
  // Out: nothing. Effects: gives a complete, possible day.
  function change(value: string) {
    setText(value)
    if (isDay(value)) {
      onChange(value)
    }
  }

  return (
    <Field label={label} htmlFor={id} error={error}>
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
          if (e.target.value === '' && day !== undefined && !e.target.validity.badInput) {
            onChange(undefined)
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
