import { useParams } from 'react-router'
import { PageTitle } from '../components/PageTitle'

// BookPage
// Inputs: the book id, read from the address (#/livres/:id).
// Output: the book edit page. Empty for now: filled in step 5.
// Effects: none.
export function BookPage() {
  const { id } = useParams()
  return <PageTitle>Page livre {id}</PageTitle>
}
