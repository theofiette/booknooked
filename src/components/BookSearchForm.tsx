import { useId, useState, type FormEvent } from 'react'
import styled from 'styled-components'
import { isSearchable, type BookSearchQuery } from '../services/googleBooks'
import { Button } from './Button'
import { Field, Input } from './Field'

// BookSearchForm
// Inputs: initialQuery, the text shown when the form appears; searching,
// true while a search runs (disables the button); onSearch, called with
// the query when the user submits a title and/or an author.
// Output: the "Titre" and "Auteur" fields and the "Rechercher" button.
// Effects: none besides calling onSearch.
export function BookSearchForm({
  initialQuery,
  searching,
  onSearch,
}: {
  initialQuery: BookSearchQuery
  searching: boolean
  onSearch: (query: BookSearchQuery) => void
}) {
  const [query, setQuery] = useState(initialQuery)
  const titleId = useId()
  const authorId = useId()

  // handleSubmit
  // In: the submit event. Out: nothing. Effects: calls onSearch.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSearchable(query)) {
      onSearch(query)
    }
  }

  return (
    <Form onSubmit={handleSubmit} role="search">
      <Field label="Titre" htmlFor={titleId}>
        <Input
          id={titleId}
          value={query.title}
          onChange={(e) => setQuery({ ...query, title: e.target.value })}
          autoFocus
        />
      </Field>
      <Field label="Auteur" htmlFor={authorId}>
        <Input
          id={authorId}
          value={query.author}
          onChange={(e) => setQuery({ ...query, author: e.target.value })}
        />
      </Field>
      <Button type="submit" disabled={searching || !isSearchable(query)}>
        Rechercher
      </Button>
    </Form>
  )
}

const Form = styled.form`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto;
  align-items: end;
  gap: ${({ theme }) => theme.spacing.md};
`
