import { Link } from 'react-router'
import styled from 'styled-components'
import { paths } from '../app/routes'
import { PageTitle } from '../components/PageTitle'

// BookListPage
// Inputs: none.
// Output: the book list page (#/livres): title and "+ Ajouter un livre"
// button. The list itself is filled in step 4.
// Effects: navigation to #/ajouter when the button is clicked.
export function BookListPage() {
  return (
    <Header>
      <PageTitle>Liste des livres</PageTitle>
      <AddButton to={paths.addBook}>+ Ajouter un livre</AddButton>
    </Header>
  )
}

const Header = styled.header`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing.md};
`

const AddButton = styled(Link)`
  padding: ${({ theme }) => theme.spacing.sm} ${({ theme }) => theme.spacing.md};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.colors.accent};
  color: ${({ theme }) => theme.colors.accentText};
  text-decoration: none;
`
