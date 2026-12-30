import styled from 'styled-components'
import { STATUS_STEPS } from '../domain/status'
import type { Book, BookStatus } from '../domain/types'
import { TextButton } from './Button'

// StatusActions
// Inputs: book, the book; checkbox, true to show « Lu » as a checkbox
// (ticked for a book read); onStatus, called with the new status.
// Output: the quick status changes of the book: the checkbox, then one
// button per possible step (« Passer en TBR », « Commencer », « Terminer »,
// « DNF »). Nothing when there is neither.
// Effects: none besides calling onStatus (the caller saves).
export function StatusActions({
  book,
  checkbox,
  onStatus,
}: {
  book: Book
  checkbox: boolean
  onStatus: (status: BookStatus) => void
}) {
  const steps = STATUS_STEPS[book.status]
  if (!checkbox && steps.length === 0) {
    return null
  }
  return (
    <Actions>
      {checkbox && (
        <CheckLabel>
          <Checkbox
            type="checkbox"
            aria-label={`Lu : ${book.title}`}
            checked={book.status === 'lu'}
            onChange={(e) => onStatus(e.target.checked ? 'lu' : 'a_lire')}
          />
          Lu
        </CheckLabel>
      )}
      {steps.map(({ label, status }) => (
        <TextButton key={status} type="button" aria-label={`${label} : ${book.title}`} onClick={() => onStatus(status)}>
          {label}
        </TextButton>
      ))}
    </Actions>
  )
}

const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.xs} ${({ theme }) => theme.spacing.md};
  font-size: ${({ theme }) => theme.fontSizes.small};
`

const CheckLabel = styled.label`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.xs};
  cursor: pointer;
`

const Checkbox = styled.input`
  width: ${({ theme }) => theme.layout.checkboxSize};
  height: ${({ theme }) => theme.layout.checkboxSize};
  margin: 0;
  accent-color: ${({ theme }) => theme.action.background};
  cursor: pointer;
`
