import { useId, useState } from 'react'
import { dayOf } from '../domain/readingDates'
import { monthName, planMonths, slotOfBook, UNDATED } from '../domain/readingPlan'
import type { Book } from '../domain/types'
import { Field, Select } from './Field'

// PlanField
// Inputs: book, a book to read; books, the whole library (it gives the
// months offered); onSave, called with the new month 'YYYY-MM', or
// undefined for no date.
// Output: « Prévu pour », a menu: « Sans date », then every month that
// the reading plan shows. (Safari has no month field of its own.)
// Effects: none besides calling onSave (the caller saves).
export function PlanField({
  book,
  books,
  onSave,
}: {
  book: Book
  books: readonly Book[]
  onSave: (month: string | undefined) => void
}) {
  const id = useId()
  const [thisMonth] = useState(() => dayOf(new Date()).slice(0, 7))
  return (
    <Field label="Prévu pour" htmlFor={id}>
      <Select
        id={id}
        value={slotOfBook(book, thisMonth)}
        onChange={(e) => onSave(e.target.value === UNDATED ? undefined : e.target.value)}
      >
        <option value={UNDATED}>Sans date</option>
        {planMonths([...books, book], thisMonth).map((month) => (
          <option key={month} value={month}>
            {`${monthName(month)} ${month.slice(0, 4)}`}
          </option>
        ))}
      </Select>
    </Field>
  )
}
