import { useLayoutEffect, useRef, useState } from 'react'
import styled, { css } from 'styled-components'
import { TextButton } from './Button'

// ClampedText
// Inputs: children, a text that keeps its line breaks.
// Output: its first lines, then « Lire la suite » when it is longer, which
// shows the whole text; « Réduire » cuts it again.
// Effects: none (measures the text once it is on the page).
export function ClampedText({ children }: { children: string }) {
  const text = useRef<HTMLParagraphElement>(null)
  const [open, setOpen] = useState(false)
  const [tooLong, setTooLong] = useState(false)

  // Runs before the browser paints, so the button never blinks. The text is
  // only measured while it is cut: open, it always fits.
  useLayoutEffect(() => {
    const element = text.current
    if (element && !open) {
      setTooLong(element.scrollHeight > element.clientHeight)
    }
  }, [children, open])

  return (
    <>
      <Text ref={text} $open={open}>
        {children}
      </Text>
      {tooLong && (
        <More type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Réduire' : 'Lire la suite'}
        </More>
      )}
    </>
  )
}

const Text = styled.p<{ $open: boolean }>`
  margin: 0;
  overflow-wrap: anywhere;
  font-size: ${({ theme }) => theme.fontSizes.small};
  white-space: pre-line;
  ${({ $open }) =>
    !$open &&
    css`
      display: -webkit-box;
      overflow: hidden;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: ${({ theme }) => theme.layout.summaryLines};
    `}
`

const More = styled(TextButton)`
  margin-top: ${({ theme }) => theme.spacing.xs};
  font-size: ${({ theme }) => theme.fontSizes.small};
`
