import { useEffect, useRef, useState } from 'react'
import { TextArea } from './Field'

/** Time without typing after which the text is saved, in milliseconds. */
const SAVE_DELAY_MS = 800

// AutoSaveTextArea
// Inputs: label, its name for screen readers; value, the saved text (read once, when the
// field appears: this field is the only place that changes it);
// placeholder; onSave, called with the text to save.
// Output: a multi-line text field without a save button: the text is
// saved when the user stops typing for a moment, when the field loses the
// focus, and when the page closes with unsaved changes.
// Effects: calls onSave (the caller writes to the database).
export function AutoSaveTextArea({
  label,
  value,
  placeholder,
  onSave,
}: {
  label: string
  value: string
  placeholder?: string
  onSave: (text: string) => void
}) {
  const [draft, setDraft] = useState(value)
  const timer = useRef<number | undefined>(undefined)
  // The latest text not saved yet, and the latest onSave, read by the
  // timer and by the cleanup when the page closes.
  const pending = useRef<string | null>(null)
  const save = useRef(onSave)

  useEffect(() => {
    save.current = onSave
  }, [onSave])

  // flush
  // In: nothing. Out: nothing. Effects: saves the pending text, if any.
  function flush() {
    window.clearTimeout(timer.current)
    if (pending.current !== null) {
      save.current(pending.current)
      pending.current = null
    }
  }

  // Saves what is left when the field disappears (e.g. page change).
  useEffect(
    () => () => {
      window.clearTimeout(timer.current)
      if (pending.current !== null) {
        save.current(pending.current)
      }
    },
    [],
  )

  return (
    <TextArea
      aria-label={label}
      value={draft}
      placeholder={placeholder}
      onChange={(e) => {
        const text = e.target.value
        setDraft(text)
        pending.current = text
        window.clearTimeout(timer.current)
        timer.current = window.setTimeout(flush, SAVE_DELAY_MS)
      }}
      onBlur={flush}
    />
  )
}
