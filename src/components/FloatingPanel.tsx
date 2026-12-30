import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import styled, { useTheme } from 'styled-components'

/** A point of the window, in pixels. */
export interface WindowPoint {
  x: number
  y: number
}

// FloatingPanel
// Inputs: at, where its top left corner goes; label, its name for screen
// readers; children; onClose, called on Escape and on a press outside.
// Output: a small window above everything, moved back inside the app's
// window when it would go past its edges, even when its content grows; it
// scrolls when it is taller than the window.
// Effects: takes the focus when it opens, and gives it back to where it was
// when Escape closes it; listens to the pointer and the keyboard while it is
// open.
export function FloatingPanel({
  at,
  label,
  children,
  onClose,
}: {
  at: WindowPoint
  label: string
  children: ReactNode
  onClose: () => void
}) {
  const theme = useTheme()
  const panel = useRef<HTMLDivElement>(null)
  const opener = useRef<Element | null>(null) // had the focus before the panel

  // A popover is drawn by the browser above the whole page: no edge of the
  // notebook cuts it.
  useLayoutEffect(() => {
    const element = panel.current
    if (!element) {
      return
    }
    element.showPopover()
    const edge = theme.layout.floatingPanelEdge
    const fit = () => {
      element.style.left = `${Math.max(edge, Math.min(at.x, window.innerWidth - element.offsetWidth - edge))}px`
      element.style.top = `${Math.max(edge, Math.min(at.y, window.innerHeight - element.offsetHeight - edge))}px`
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(element)
    return () => observer.disconnect()
  }, [at, theme])

  useEffect(() => {
    // The panel may already have the focus: React runs effects twice in development.
    if (!panel.current?.contains(document.activeElement)) {
      opener.current = document.activeElement
    }
    panel.current?.querySelector<HTMLElement>('button, input')?.focus()
  }, [])

  useEffect(() => {
    const press = (event: PointerEvent) => {
      if (event.target instanceof Node && !panel.current?.contains(event.target)) {
        onClose()
      }
    }
    const key = (event: KeyboardEvent) => {
      // Escape in a confirmation only closes the confirmation.
      const inDialog = event.target instanceof Element && event.target.closest('dialog') !== null
      if (event.key === 'Escape' && !inDialog) {
        if (opener.current instanceof HTMLElement) {
          opener.current.focus()
        }
        onClose()
      }
    }
    window.addEventListener('pointerdown', press, true)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('pointerdown', press, true)
      window.removeEventListener('keydown', key)
    }
  })

  return (
    <Panel ref={panel} popover="manual" role="dialog" aria-label={label} data-panel>
      {children}
    </Panel>
  )
}

const Panel = styled.div`
  position: fixed;
  inset: auto;
  margin: 0;
  max-width: ${({ theme }) => theme.layout.floatingPanelMaxWidth};
  max-height: calc(100vh - 2 * ${({ theme }) => theme.layout.floatingPanelEdge}px);
  overflow-y: auto;
  padding: ${({ theme }) => theme.layout.paperPanelPadding};
  border: 1px solid ${({ theme }) => theme.line.soft};
  border-radius: ${({ theme }) => theme.radii.control};
  background: ${({ theme }) => theme.surface.windowSolid};
  box-shadow: ${({ theme }) => theme.shadows.notebook};
  color: ${({ theme }) => theme.text.main};
`
