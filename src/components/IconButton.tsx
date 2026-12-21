import styled from 'styled-components'

// IconButton
// Inputs: the usual <button> props; children is a small symbol taken from
// theme.icons, and aria-label (required by the caller) its French name.
// Output: a small borderless button for secondary actions (edit, remove,
// move up or down).
// Effects: none besides calling the given handlers.
export const IconButton = styled.button`
  padding: 0 ${({ theme }) => theme.spacing.xs};
  border: none;
  border-radius: ${({ theme }) => theme.radii.sm};
  background: none;
  color: ${({ theme }) => theme.colors.textMuted};
  font: inherit;
  cursor: pointer;

  &:hover {
    color: ${({ theme }) => theme.colors.text};
    background: ${({ theme }) => theme.colors.surface};
  }

  &:disabled {
    opacity: ${({ theme }) => theme.opacity.disabled};
    cursor: not-allowed;
  }
`
