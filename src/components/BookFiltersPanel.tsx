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
import { groupTags, tagAppearance } from '../domain/tagAppearance'
import type { Tag, TagCategory } from '../domain/types'
import { TextButton } from './Button'
import { Field, Input, Select } from './Field'
import { TagChip } from './TagChip'

// BookFiltersPanel
// Inputs: filters and sort, the current choices; languages, the language
// codes found in the library; tags and categories, to build the tag
// filter; onFiltersChange and onSortChange, called with the new choices.
// Output: the author field, the language, minimum rating and sort menus,
// a folding list of tags to toggle (a book must have all the chosen
// tags), and « Effacer les filtres » when a filter is set.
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
  // The tag list starts unfolded only when tags are already chosen.
  const [tagsOpen, setTagsOpen] = useState(filters.tagIds.length > 0)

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

      <TagFilter open={tagsOpen} onToggle={(e) => setTagsOpen(e.currentTarget.open)}>
        <summary>
          Tags{filters.tagIds.length > 0 && ` (${filters.tagIds.length} choisis)`}
        </summary>
        {groupTags(tags, categories).map((group) => (
          <Group key={group.title}>
            <GroupTitle>{group.title}</GroupTitle>
            <Chips>
              {group.tags.map((tag) => (
                <TagChip
                  key={tag.id}
                  name={tag.name}
                  appearance={tagAppearance(tag, categories)}
                  selected={filters.tagIds.includes(tag.id)}
                  onClick={() => toggleTag(tag.id)}
                />
              ))}
            </Chips>
          </Group>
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

const TagFilter = styled.details`
  & > summary {
    cursor: pointer;
    font-size: ${({ theme }) => theme.fontSizes.small};
    font-weight: ${({ theme }) => theme.fontWeights.bold};
  }
`

const Group = styled.div`
  margin-top: ${({ theme }) => theme.spacing.sm};
`

const GroupTitle = styled.p`
  margin: 0 0 ${({ theme }) => theme.spacing.xs};
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: ${({ theme }) => theme.fontSizes.small};
`

const Chips = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing.xs};
`
