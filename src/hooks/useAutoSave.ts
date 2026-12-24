import { useEffect, useRef, useState } from 'react'

/** Time without typing after which the text is saved, in milliseconds. */
const SAVE_DELAY_MS = 800

/**
 * useAutoSave
 * In: value, the saved text (read once, when the field appears: this field
 * is the only place that changes it); onSave, called with the text to save.
 * Out: text, what the field shows; change, to call with the text at each
 * key; flush, to call when the field loses the focus.
 * Effects: calls onSave when the user stops typing for a moment, on flush,
 * and when the field disappears with unsaved changes (e.g. page change).
 */
export function useAutoSave(
  value: string,
  onSave: (text: string) => void,
): { text: string; change: (text: string) => void; flush: () => void } {
  const [text, setText] = useState(value)
  const timer = useRef<number | undefined>(undefined)
  // The latest text not saved yet, and the latest onSave, read by the
  // timer and by the cleanup when the field disappears.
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

  // change
  // In: the new text. Out: nothing. Effects: shows it, and starts the delay again.
  function change(newText: string) {
    setText(newText)
    pending.current = newText
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(flush, SAVE_DELAY_MS)
  }

  // Saves what is left when the field disappears.
  useEffect(
    () => () => {
      window.clearTimeout(timer.current)
      if (pending.current !== null) {
        save.current(pending.current)
      }
    },
    [],
  )

  return { text, change, flush }
}
