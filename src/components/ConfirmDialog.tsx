import { useEffect, useId, useRef } from 'react'
import styled from 'styled-components'
import { Button, TextButton } from './Button'

/** One of the choices offered by a confirmation window. */
export interface ConfirmChoice {
  label: string
  onChoose: () => void
}

// ConfirmDialog
// Inputs: message, the question shown to the user; choices, the actions
// offered (e.g. « Supprimer »), shown as main buttons; onCancel, called
// on « Annuler », Échap or a click outside.
// Output: a modal window over the page (native <dialog>, which keeps the
// focus inside it), with « Annuler » and the given choices.
// Effects: none besides calling onCancel or the chosen action.
export function ConfirmDialog({
  message,
  choices,
  onCancel,
}: {
  message: string
  choices: readonly ConfirmChoice[]
  onCancel: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const messageId = useId()

  // Opens the window as a modal when it appears (see BookPreviewModal).
  useEffect(() => {
    const element = dialog.current
    if (element && !element.open) {
      element.showModal()
    }
  }, [])

  return (
    <Dialog
      ref={dialog}
      aria-describedby={messageId}
      onClose={onCancel}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onCancel()
        }
      }}
    >
      <Content>
        <Message id={messageId}>{message}</Message>
        <Actions>
          <TextButton type="button" onClick={onCancel}>
            Annuler
          </TextButton>
          {choices.map((choice) => (
            <Button key={choice.label} type="button" onClick={choice.onChoose}>
              {choice.label}
            </Button>
          ))}
        </Actions>
      </Content>
    </Dialog>
  )
}

const Dialog = styled.dialog`
  width: 100%;
  max-width: ${({ theme }) => theme.layout.contentMaxWidth};
  padding: 0;
  border: none;
  border-radius: ${({ theme }) => theme.radii.md};
  background: ${({ theme }) => theme.colors.background};
  color: ${({ theme }) => theme.colors.text};

  &::backdrop {
    background: ${({ theme }) => theme.colors.backdrop};
  }
`

const Content = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.lg};
  padding: ${({ theme }) => theme.spacing.lg};
`

const Message = styled.p`
  margin: 0;
  overflow-wrap: anywhere;
`

const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: ${({ theme }) => theme.spacing.md};
`
