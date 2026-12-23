import { useEffect, useRef, useState } from 'react'
import styled from 'styled-components'

/** Time without typing after which the text is saved, in milliseconds. */
const SAVE_DELAY_MS = 800

// AutoSaveTextArea
// Inputs: label, its name for screen readers; value, the saved text (read once, when the
// field appears: this field is the only place that changes it);
// short, true for one line at least instead of a few; autoFocus, to write in it at
// once; onDraft, called with the text at each key; onSave, called with the
// text to save.
// Output: a text field written directly on its paper (no frame, and as
// tall as its text where the browser allows it), without a save button: the text is
// saved when the user stops typing for a moment, when the field loses the
// focus, and when the page closes with unsaved changes.
// Effects: calls onDraft and onSave (the caller keeps the draft, then writes
// to the database).
export function AutoSaveTextArea({
  label,
  value,
  short = false,
  autoFocus = false,
  onDraft,
  onSave,
}: {
  label: string
  value: string
  short?: boolean
  autoFocus?: boolean
  onDraft: (text: string) => void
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
    <PaperText
      aria-label={label}
      value={draft}
      $short={short}
      autoFocus={autoFocus}
      onChange={(e) => {
        const text = e.target.value
        setDraft(text)
        pending.current = text
        onDraft(text)
        window.clearTimeout(timer.current)
        timer.current = window.setTimeout(flush, SAVE_DELAY_MS)
      }}
      onBlur={flush}
    />
  )
}

const PaperText = styled.textarea<{ $short: boolean }>`
  display: block;
  width: 100%;
  min-height: ${({ theme, $short }) => ($short ? theme.layout.blockTextMinHeight : theme.layout.paperTextMinHeight)};
  padding: 0;
  border: none;
  background: none;
  color: inherit;
  font: inherit;
  line-height: inherit;
  /* Fills the paper, which is resized instead of the field. */
  flex: 1;
  resize: none;
  field-sizing: content;
`
