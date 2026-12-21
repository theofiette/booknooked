import { useId, useState } from 'react'
import styled from 'styled-components'
import {
  BOOK_SORTS,
  emptyFilters,
  formatRating,
  hasActiveFilters,
  languageLabel,
  MIN_RATING_CHOICES,
  type BookFilters,
  type BookSortKey,
} from '../domain/bookList'
import { groupTags, tagAppearance, type TagGroup } from '../domain/tagAppearance'
import type { Tag, TagCategory } from '../domain/types'
import { TextButton } from './Button'
import { Field, Input, Select } from './Field'
import { TagChip } from './TagChip'

// BookFiltersPanel
// Inputs: filters and sort, the current choices; languages, the language
// codes found in the library; tags and categories, to build the tag
// filter; onFiltersChange and onSortChange, called with the new choices.
// Output: the author field, the language, minimum rating and sort menus,
// the tag filter (one folding list per category, opened by a click on its
// name; a book must have all the chosen tags), and « Effacer les filtres »
// when a filter is set.
// Effects: none besides calling the handlers.
export function BookFiltersPanel({
  filters,
  sort,
  languages,
  tags,
  categories,
  onFiltersChange,
  onSortChange,
}: {
  filters: BookFilters
  sort: BookSortKey
  languages: readonly string[]
  tags: readonly Tag[]
  categories: readonly TagCategory[]
  onFiltersChange: (filters: BookFilters) => void
  onSortChange: (sort: BookSortKey) => void
}) {
  const ids = { author: useId(), language: useId(), rating: useId(), sort: useId() }

  // toggleTag
  // In: a tag id. Out: nothing. Effects: adds it to the tag filter, or
  // removes it if it was already chosen.
  function toggleTag(id: string) {
    const tagIds = filters.tagIds.includes(id)
      ? filters.tagIds.filter((t) => t !== id)
      : [...filters.tagIds, id]
    onFiltersChange({ ...filters, tagIds })
  }

  return (
    <Panel>
      <Controls>
        <Field label="Auteur" htmlFor={ids.author}>
          <Input
            id={ids.author}
            type="search"
            value={filters.author}
            placeholder="Nom de l’auteur"
            onChange={(e) => onFiltersChange({ ...filters, author: e.target.value })}
          />
        </Field>
        <Field label="Langue" htmlFor={ids.language}>
          <Select
            id={ids.language}
            value={filters.language}
            onChange={(e) => onFiltersChange({ ...filters, language: e.target.value })}
          >
            <option value="">Toutes</option>
            {languages.map((code) => (
              <option key={code} value={code}>
                {languageLabel(code)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Note minimale" htmlFor={ids.rating}>
          <Select
            id={ids.rating}
            value={filters.minRating === undefined ? '' : String(filters.minRating)}
            onChange={(e) => {
              const minRating = e.target.value === '' ? undefined : Number(e.target.value)
              onFiltersChange({ ...filters, minRating })
            }}
          >
            <option value="">Toutes</option>
            {MIN_RATING_CHOICES.map((rating) => (
              <option key={rating} value={String(rating)}>
                {formatRating(rating)} et plus
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Trier par" htmlFor={ids.sort}>
          <Select
            id={ids.sort}
            value={sort}
            onChange={(e) => {
              const found = BOOK_SORTS.find((s) => s.key === e.target.value)
              if (found) {
                onSortChange(found.key)
              }
            }}
          >
            {BOOK_SORTS.map(({ key, label }) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
      </Controls>

      <TagFilter>
        <TagFilterTitle>Tags</TagFilterTitle>
        {groupTags(tags, categories).map((group) => (
          <TagGroupFilter
            key={group.title}
            group={group}
            categories={categories}
            chosen={filters.tagIds}
            onToggle={toggleTag}
          />
        ))}
      </TagFilter>

      {hasActiveFilters(filters) && (
        <div>
          <TextButton type="button" onClick={() => onFiltersChange(emptyFilters())}>
            Effacer les filtres
          </TextButton>
        </div>
      )}
    </Panel>
  )
}

// TagGroupFilter
// Inputs: group, a category (or « Tags libres ») and its tags; categories,
// to color the tags; chosen, the ids of the tags in the filter; onToggle,
// called with the tag the user clicks.
// Output: the group's name, with how many of its tags are chosen; its tags
// only show once the user clicks the name. A group that already has
// chosen tags starts unfolded.
// Effects: none besides calling onToggle.
function TagGroupFilter({
  group,
  categories,
  chosen,
  onToggle,
}: {
  group: TagGroup
  categories: readonly TagCategory[]
  chosen: readonly string[]
  onToggle: (id: string) => void
}) {
  const count = group.tags.filter((t) => chosen.includes(t.id)).length
  const [open, setOpen] = useState(count > 0)
  return (
    <Group open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>
        {group.title}
        {count > 0 && ` (${count})`}
      </summary>
      <Chips>
        {group.tags.map((tag) => (
          <TagChip
            key={tag.id}
            name={tag.name}
            appearance={tagAppearance(tag, categories)}
            selected={chosen.includes(tag.id)}
            onClick={() => onToggle(tag.id)}
          />
        ))}
      </Chips>
    </Group>
  )
}

const Panel = styled.section`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.md};
`

const Controls = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(${({ theme }) => theme.layout.bookGridColumnMin}, 1fr));
  gap: ${({ theme }) => theme.spacing.md};
`

const TagFilter = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.xs};
`

const TagFilterTitle = styled.p`
  margin: 0;
  font-size: ${({ theme }) => theme.fontSizes.small};
  font-weight: ${({ theme }) => theme.fontWeights.bold};
`

const Group = styled.details`
  & > summary {
    cursor: pointer;
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: ${({ theme }) => theme.fontSizes.small};
  }

  &[open] > summary {
    margin-bottom: ${({ theme }) => theme.spacing.xs};
  }
`

const Chips = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing.xs};
`
