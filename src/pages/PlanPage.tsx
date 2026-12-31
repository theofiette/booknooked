import { ReadingPlan } from '../components/ReadingPlan'
import { PageTitle } from '../components/PageTitle'
import { useBooks } from '../hooks/useBooks'

// PlanPage
// Inputs: none.
// Output: the TBR page (#/tbr): its title, then the reading plan (see
// ReadingPlan) once the books are loaded.
// Effects: database (live reads; ReadingPlan saves its changes).
export function PlanPage() {
  const books = useBooks()
  return books ? <ReadingPlan books={books} /> : <PageTitle>TBR</PageTitle>
}
