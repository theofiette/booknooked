import styled from 'styled-components'

// IconButton
// Inputs: the usual <button> props; children is an <Icon>, and aria-label (required by the caller) its French name.
// Output: a small borderless button for secondary actions (edit, remove,
// move up or down).
// Effects: none besides calling the given handlers.
export const IconButton = styled.button`
  padding: 0 ${({ theme }) => theme.spacing.xs};
  border: none;
  border-radius: ${({ theme }) => theme.radii.sm};
  background: none;
  color: ${({ theme }) => theme.text.muted};
  font: inherit;
  cursor: pointer;

  &:hover {
    color: ${({ theme }) => theme.text.main};
    background: ${({ theme }) => theme.surface.hover};
  }

  &:disabled {
    opacity: ${({ theme }) => theme.opacity.disabled};
    cursor: not-allowed;
  }
`
