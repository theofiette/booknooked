import styled from 'styled-components'

// Button
// Inputs: the usual <button> props (children, onClick, type, disabled…).
// Output: the app's main action button (filled accent color).
// Effects: none besides calling the given handlers.
export const Button = styled.button`
  padding: ${({ theme }) => theme.spacing.sm} ${({ theme }) => theme.spacing.md};
  border: none;
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.colors.accent};
  color: ${({ theme }) => theme.colors.accentText};
  font: inherit;
  cursor: pointer;

  &:disabled {
    opacity: ${({ theme }) => theme.opacity.disabled};
    cursor: not-allowed;
  }
`

// TextButton
// Inputs: the usual <button> props.
// Output: a button that looks like a link (secondary actions such as
// "Saisie manuelle").
// Effects: none besides calling the given handlers.
export const TextButton = styled.button`
  padding: 0;
  border: none;
  background: none;
  color: ${({ theme }) => theme.colors.text};
  font: inherit;
  text-decoration: underline;
  cursor: pointer;
`
