import { useEffect, useRef, type ReactNode } from 'react'
import styled from 'styled-components'

/** Attribute of the button that opens the panel: a press on it does not
 * count as a press outside, or the panel would close then open again. */
export const PANEL_BUTTON = { 'data-panel-button': '' } as const

/** Where a panel is over its paper, in pixels. */
export interface PanelPlace {
  left: number // from the left edge of the paper
  width: number
}

// PaperPanel
// Inputs: place, its position and width over the paper (see placePanel);
// children, the choices; onClose, called on Escape and on
// a press outside the panel.
// Output: a small window that floats over the paper, so that the paper
// keeps its size.
// Effects: listens to the pointer and the keyboard while it is open.
export function PaperPanel({
  place,
  children,
  onClose,
}: {
  place: PanelPlace
  children: ReactNode
  onClose: () => void
}) {
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const press = (event: PointerEvent) => {
      const target = event.target
      if (target instanceof Element && !panel.current?.contains(target) && !target.closest('[data-panel-button]')) {
        onClose()
      }
    }
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    // Heard on the way down: the pieces stop the press on its way up.
    window.addEventListener('pointerdown', press, true)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('pointerdown', press, true)
      window.removeEventListener('keydown', key)
    }
  })

  return (
    // The press stays in the panel: it must not drag the paper below.
    <Panel ref={panel} data-paper-panel data-panel style={place} onPointerDown={(e) => e.stopPropagation()}>
      {children}
    </Panel>
  )
}

/**
 * Places the panel of a paper.
 * In: the button that opens it and the panel's usual width, in pixels. Out:
 * its place: right edges aligned, unless the panel would then go past the
 * edges of the page; never wider than the page. Effects: none (reads the
 * page).
 */
export function placePanel(button: HTMLElement, usualWidth: number): PanelPlace {
  const piece = button.closest<HTMLElement>('[data-piece]')
  const page = piece?.offsetParent
  if (!piece || !page) {
    return { left: 0, width: usualWidth }
  }
  const width = Math.min(usualWidth, page.clientWidth)
  const aligned = piece.offsetWidth - width
  const last = page.clientWidth - width - piece.offsetLeft
  return { left: Math.max(-piece.offsetLeft, Math.min(aligned, last)), width }
}

const Panel = styled.div`
  position: absolute;
  z-index: 2;
  top: ${({ theme }) => theme.layout.paperPanelTop};
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.sm};
  padding: ${({ theme }) => theme.layout.paperPanelPadding};
  border: 1px solid ${({ theme }) => theme.line.soft};
  border-radius: ${({ theme }) => theme.radii.control};
  background: ${({ theme }) => theme.surface.windowSolid};
  box-shadow: ${({ theme }) => theme.shadows.notebook};
  cursor: default;
`
