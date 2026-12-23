import { Link } from 'react-router'
import styled, { css } from 'styled-components'

// Button
// Inputs: the usual <button> props (children, onClick, type, disabled…).
// Output: the app's main action button (filled accent color).
// Effects: none besides calling the given handlers.
// As tall as a text field, so that both line up side by side.
const mainActionStyle = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: ${({ theme }) => theme.layout.controlHeight};
  padding: ${({ theme }) => theme.spacing.sm} ${({ theme }) => theme.spacing.md};
  border: none;
  border-radius: ${({ theme }) => theme.radii.control};
  background: ${({ theme }) => theme.action.background};
  color: ${({ theme }) => theme.action.text};
  font: inherit;
  text-decoration: none;
  cursor: pointer;
  transition: background ${({ theme }) => theme.motion.fade};

  &:hover:not(:disabled) {
    background: ${({ theme }) => theme.action.hover};
  }
`

export const Button = styled.button`
  ${mainActionStyle}

  &:disabled {
    opacity: ${({ theme }) => theme.opacity.disabled};
    cursor: not-allowed;
  }
`

// OutlineButton
// Inputs: the usual <button> props.
// Output: a quieter button, outlined instead of filled, for the action that
// stands beside a main one. Same size as Button.
// Effects: none besides calling the given handlers.
export const OutlineButton = styled(Button)`
  background: none;
  box-shadow: inset 0 0 0 1px ${({ theme }) => theme.line.strong};
  color: ${({ theme }) => theme.text.main};

  &:hover:not(:disabled) {
    background: ${({ theme }) => theme.surface.hover};
  }
`

// TextButton
// Inputs: the usual <button> props.
// Output: a button that looks like a link (secondary actions such as
// "Saisie manuelle").
// Effects: none besides calling the given handlers.
export const TextButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.xs};
  padding: 0;
  border: none;
  background: none;
  color: ${({ theme }) => theme.text.main};
  font: inherit;
  text-decoration: underline;
  cursor: pointer;
`

// ButtonLink
// Inputs: the usual <Link> props (to, children…).
// Output: a navigation link that looks like the main action button (e.g.
// « + Ajouter un livre », « Ouvrir la fiche »).
// Effects: navigation when clicked.
export const ButtonLink = styled(Link)`
  ${mainActionStyle}
`
