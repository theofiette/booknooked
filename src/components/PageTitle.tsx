import styled from 'styled-components'
import { serifTitle } from '../theme/mixins'

// PageTitle
// Inputs: children, the title text.
// Output: the main heading (h1) of a page.
// Effects: none.
export const PageTitle = styled.h1`
  ${serifTitle}
  margin: 0 0 ${({ theme }) => theme.spacing.lg};
  font-size: ${({ theme }) => theme.fontSizes.title};
`
