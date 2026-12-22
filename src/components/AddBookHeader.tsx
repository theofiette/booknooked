import styled from 'styled-components'
import { paths } from '../app/routes'
import { ButtonLink } from './Button'
import { PageTitle } from './PageTitle'

// AddBookHeader
// Inputs: title, the name of the page.
// Output: the top of a page that lists books: its title, and
// « + Ajouter un livre » on the right.
// Effects: navigation to the add-a-book page when the button is clicked.
export function AddBookHeader({ title }: { title: string }) {
  return (
    <Header>
      <PageTitle>{title}</PageTitle>
      <ButtonLink to={paths.addBook}>+ Ajouter un livre</ButtonLink>
    </Header>
  )
}

const Header = styled.header`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing.md};
`
