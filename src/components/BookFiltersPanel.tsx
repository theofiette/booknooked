import { useId } from 'react'
import styled from 'styled-components'
import { capsLabel } from '../theme/mixins'
import {
  emptyFilters,
  hasActiveFilters,
  type BookFilters,
  type BookSortKey,
} from '../domain/bookList'
import { groupTags, tagAppearance } from '../domain/tagAppearance'
import type { Tag, TagCategory } from '../domain/types'
import { playGesture } from '../hooks/useSound'
import { TextButton } from './Button'
import { Input, Select } from './Field'
import { Icon } from './Icon'
import { TagChip } from './TagChip'

// BookFiltersPanel
// Inputs: filters and sort, the current choices; sorts, the orders offered; tags and categories, to
// build the tag filter; tagsOpen, whether the tag filter is unfolded;
// onFiltersChange, onSortChange and onTagsOpenChange, called with the new
// choices.
// Output: one row with the search field (title or author), the sort menu
// and the « Tags » button, which unfolds the tags of every category (a book
// must have all the chosen tags). When a filter is set, a last row shows
// the chosen tags (a click removes one) and « Effacer les filtres », even
// while the tag filter is folded. It comes last so that choosing a first
// tag does not push the others down.
// Effects: none besides calling the handlers.
export function BookFiltersPanel({
  filters,
  sort,
  sorts,
  tags,
  categories,
  tagsOpen,
  onFiltersChange,
  onSortChange,
  onTagsOpenChange,
}: {
  filters: BookFilters
  sort: BookSortKey
  sorts: readonly { key: BookSortKey; label: string }[]
  tags: readonly Tag[]
  categories: readonly TagCategory[]
  tagsOpen: boolean
  onFiltersChange: (filters: BookFilters) => void
  onSortChange: (sort: BookSortKey) => void
  onTagsOpenChange: (open: boolean) => void
}) {
  const ids = { sort: useId(), tags: useId() }
  const chosen = tags.filter((tag) => filters.tagIds.includes(tag.id))

  // toggleTag
  // In: a tag id. Out: nothing. Effects: adds it to the tag filter, or
  // removes it if it was already chosen.
  function toggleTag(id: string) {
    const tagIds = filters.tagIds.includes(id)
      ? filters.tagIds.filter((t) => t !== id)
      : [...filters.tagIds, id]
    onFiltersChange({ ...filters, tagIds })
  }

  // chip
  // In: a tag. Out: its toggle button. Effects: none (the click toggles it).
  const chip = (tag: Tag) => (
    <TagChip
      key={tag.id}
      name={tag.name}
      appearance={tagAppearance(tag, categories)}
      selected={filters.tagIds.includes(tag.id)}
      onClick={() => {
        playGesture('pick')
        toggleTag(tag.id)
      }}
    />
  )

  return (
    <Panel>
      <Controls>
        <Search
          type="search"
          aria-label="Titre ou auteur"
          placeholder="Titre ou auteur"
          value={filters.search}
          onChange={(e) => onFiltersChange({ ...filters, search: e.target.value })}
        />
        <Sort>
          <Label htmlFor={ids.sort}>Trier par</Label>
          <Select
            id={ids.sort}
            value={sort}
            onChange={(e) => {
              const found = sorts.find((s) => s.key === e.target.value)
              if (found) {
                onSortChange(found.key)
              }
            }}
          >
            {sorts.map(({ key, label }) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </Select>
        </Sort>
        {tags.length > 0 && (
          <TagsButton
            type="button"
            aria-expanded={tagsOpen}
            aria-controls={ids.tags}
            onClick={() => {
              playGesture('pick')
              onTagsOpenChange(!tagsOpen)
            }}
          >
            Tags <Icon name="expand" />
          </TagsButton>
        )}
      </Controls>

      {tagsOpen && tags.length > 0 && (
        <Groups id={ids.tags}>
          {groupTags(tags, categories).map((group) => (
            <div key={group.title} role="group" aria-label={group.title}>
              <GroupTitle>{group.title}</GroupTitle>
              <Chips>{group.tags.map(chip)}</Chips>
            </div>
          ))}
        </Groups>
      )}

      {hasActiveFilters(filters) && (
        <Chips>
          {chosen.map(chip)}
          <TextButton
            type="button"
            onClick={() => {
              playGesture('pick')
              onFiltersChange(emptyFilters())
            }}
          >
            Effacer les filtres
          </TextButton>
        </Chips>
      )}
    </Panel>
  )
}

const Panel = styled.section`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.md};
`

// The sort and the tags go under the search when it would become too short.
const Controls = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.md};
`

const Search = styled(Input)`
  flex: 1;
  min-width: ${({ theme }) => theme.narrow.searchMinWidth};
`

const Sort = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.sm};
`

const Label = styled.label`
  ${capsLabel}
  white-space: nowrap;
`

// Looks like the fields beside it; its arrow points up once unfolded.
const TagsButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.sm};
  min-height: ${({ theme }) => theme.layout.controlHeight};
  padding: ${({ theme }) => `${theme.spacing.sm} ${theme.spacing.md}`};
  border: 1px solid ${({ theme }) => theme.line.soft};
  border-radius: ${({ theme }) => theme.radii.control};
  background: ${({ theme }) => theme.surface.control};
  color: ${({ theme }) => theme.text.main};
  font: inherit;
  cursor: pointer;

  &[aria-expanded='true'] svg {
    transform: scaleY(-1);
  }
`

const Groups = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.md};
`

const GroupTitle = styled.p`
  ${capsLabel}
  margin: 0 0 ${({ theme }) => theme.spacing.xs};
`

const Chips = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.sm};
`
