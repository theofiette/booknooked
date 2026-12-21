import styled from 'styled-components'

// PageTitle
// Inputs: children, the title text.
// Output: the main heading (h1) of a page.
// Effects: none.
export const PageTitle = styled.h1`
  margin: 0 0 ${({ theme }) => theme.spacing.lg};
  font-size: ${({ theme }) => theme.fontSizes.title};
  font-weight: ${({ theme }) => theme.fontWeights.bold};
`
