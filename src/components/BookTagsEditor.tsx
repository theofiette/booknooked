import { useState } from 'react'
import styled, { useTheme } from 'styled-components'
import { setBookTag } from '../db/books'
import {
  addTag,
  addTagCategory,
  deleteTag,
  deleteTagCategory,
  updateTag,
  updateTagCategory,
} from '../db/tags'
import { tagAppearance } from '../domain/tagAppearance'
import {
  checkCategoryName,
  checkTagName,
  currentColor,
  DEFAULT_NEW_TAG_SHAPE,
  pickPastelColor,
  takenColors,
} from '../domain/tagColors'
import type { Book, Tag, TagCategory, TagShape } from '../domain/types'
import { TextButton } from './Button'
import { ColorShapePicker } from './ColorShapePicker'
import { ConfirmDialog, type ConfirmChoice } from './ConfirmDialog'
import { Icon } from './Icon'
import { IconButton } from './IconButton'
import { NameForm } from './NameForm'
import { TagChip } from './TagChip'

/** What is being edited in the tag panel, if anything. */
type Editing = { kind: 'tag'; id: string } | { kind: 'category'; id: string } | null

/** A confirmation waiting for the user's answer. */
interface PendingConfirm {
  message: string
  choices: ConfirmChoice[]
}

// BookTagsEditor
// Inputs: book, the book shown (kept up to date by the page's live query);
// tags and categories, every tag and category; onError, called with a
// French message when a save fails.
// Output: the book's tags (each with a × to take it off the book) and
// « + Ajouter des tags », which opens a panel listing every category, then
// the free tags, each folded until the user clicks its name: a click on a
// tag puts it on the book or takes it off. The « Modifier les tags » mode
// creates tags (in a category or free) and categories, renames them,
// changes their color and shape, and deletes them after a confirmation.
// Effects: database (book tags, tags and categories).
export function BookTagsEditor({
  book,
  tags,
  categories,
  onError,
}: {
  book: Book
  tags: readonly Tag[]
  categories: readonly TagCategory[]
  onError: (message: string) => void
}) {
  const theme = useTheme()
  const [open, setOpen] = useState(false)
  const [editMode, setEditMode] = useState(false)
  const [editing, setEditing] = useState<Editing>(null)
  const [confirm, setConfirm] = useState<PendingConfirm | null>(null)
  // Groups unfolded by the user (category id, or 'free'); all start folded.
  const [openGroups, setOpenGroups] = useState<ReadonlySet<string>>(new Set())

  const sortedCategories = [...categories].sort((a, b) => a.order - b.order)
  const knownCategories = new Set(categories.map((c) => c.id))
  const bookTags = book.tagIds
    .map((id) => tags.find((t) => t.id === id))
    .filter((t): t is Tag => t !== undefined)

  // run
  // In: a database action. Out: nothing.
  // Effects: runs it; reports a French error message if it fails.
  async function run(action: () => Promise<unknown>) {
    try {
      await action()
    } catch (error) {
      console.error('Could not save the tags', error)
      onError('La modification des tags a échoué. Réessayer.')
    }
  }

  // newColor
  // In: nothing. Out: a pastel color not used by another category or free
  // tag (the least used one when all are taken). Effects: none.
  function newColor(): string {
    return pickPastelColor(Object.keys(theme.tagPalette), takenColors(categories, tags))
  }

  // askDeleteTag
  // In: the tag. Out: nothing. Effects: opens the confirmation; on yes,
  // deletes the tag from the database and from every book.
  function askDeleteTag(tag: Tag) {
    setConfirm({
      message: `Supprimer le tag « ${tag.name} » ? Il sera retiré de tous les livres.`,
      choices: [
        {
          label: 'Supprimer',
          onChoose: () => {
            setConfirm(null)
            setEditing(null)
            void run(() => deleteTag(tag.id))
          },
        },
      ],
    })
  }

  // askDeleteCategory
  // In: the category. Out: nothing. Effects: opens the confirmation, which
  // asks what to do with its tags; then deletes the category.
  function askDeleteCategory(category: TagCategory) {
    const done = () => {
      setConfirm(null)
      setEditing(null)
    }
    setConfirm({
      message: `Supprimer la catégorie « ${category.name} » ? Ses tags peuvent être supprimés de tous les livres, ou gardés comme tags libres.`,
      choices: [
        {
          label: 'Garder ses tags (tags libres)',
          onChoose: () => {
            done()
            void run(() => deleteTagCategory(category.id, 'keepAsFreeTags'))
          },
        },
        {
          label: 'Supprimer ses tags',
          onChoose: () => {
            done()
            void run(() => deleteTagCategory(category.id, 'deleteTags'))
          },
        },
      ],
    })
  }

  // renderGroup
  // In: the group title, its category (undefined for free tags) and its
  // tags. Out: the group's heading, its tags as toggles, the editor of the
  // tag or category being edited, and the « new tag » form.
  // Effects: none (the returned elements save when used).
  function renderGroup(title: string, category: TagCategory | undefined, groupTags: readonly Tag[]) {
    const categoryId = category?.id
    const editedTag = groupTags.find((t) => editing?.kind === 'tag' && editing.id === t.id)
    const editingCategory = category !== undefined && editing?.kind === 'category' && editing.id === category.id
    const groupKey = categoryId ?? 'free'
    const count = groupTags.filter((t) => book.tagIds.includes(t.id)).length
    return (
      <Group
        key={groupKey}
        open={openGroups.has(groupKey)}
        onToggle={(e) => {
          const isOpen = e.currentTarget.open
          setOpenGroups((current) => {
            const next = new Set(current)
            if (isOpen) {
              next.add(groupKey)
            } else {
              next.delete(groupKey)
            }
            return next
          })
        }}
      >
        <summary>
          {title}
          {count > 0 && ` (${count})`}
        </summary>
        <GroupBody>
          {editMode && category && !editingCategory && (
            <div>
              <TextButton type="button" onClick={() => setEditing({ kind: 'category', id: category.id })}>
                <Icon name="edit" /> Modifier la catégorie
              </TextButton>
            </div>
          )}

          {editingCategory && (
            <CategoryEditor
              key={category.id}
              category={category}
              categories={categories}
              onSave={(changes) => {
                setEditing(null)
                void run(() => updateTagCategory(category.id, changes))
              }}
              onDelete={() => askDeleteCategory(category)}
              onCancel={() => setEditing(null)}
            />
          )}

          {groupTags.length === 0 && !editMode && <Muted>Aucun tag dans ce groupe.</Muted>}
          {groupTags.length > 0 && (
            <Chips>
              {groupTags.map((tag) => {
                const onBook = book.tagIds.includes(tag.id)
                return (
                  <TagChip
                    key={tag.id}
                    name={tag.name}
                    appearance={tagAppearance(tag, categories)}
                    selected={editMode ? editedTag?.id === tag.id : onBook}
                    onClick={() =>
                      editMode
                        ? setEditing({ kind: 'tag', id: tag.id })
                        : void run(() => setBookTag(book.id, tag.id, !onBook))
                    }
                  />
                )
              })}
            </Chips>
          )}

          {editedTag && (
            <TagEditor
              key={editedTag.id}
              tag={editedTag}
              free={categoryId === undefined}
              tags={tags}
              categories={categories}
              onSave={(changes) => {
                setEditing(null)
                void run(() => updateTag(editedTag.id, changes))
              }}
              onDelete={() => askDeleteTag(editedTag)}
              onCancel={() => setEditing(null)}
            />
          )}

          {editMode && (
            <NameForm
              label={category ? `Nouveau tag dans ${category.name}` : 'Nouveau tag libre'}
              submitLabel="Créer"
              clearOnSubmit
              check={(name) => checkTagName(name, categoryId, tags)}
              onSubmit={(name) =>
                void run(() =>
                  addTag(
                    categoryId === undefined
                      ? { name, color: newColor(), shape: DEFAULT_NEW_TAG_SHAPE }
                      : { name, categoryId },
                  ),
                )
              }
            />
          )}
        </GroupBody>
      </Group>
    )
  }

  return (
    <Wrapper>
      {bookTags.length === 0 ? (
        <Muted>Aucun tag pour l’instant.</Muted>
      ) : (
        <Chips>
          {bookTags.map((tag) => (
            <ChipWithRemove key={tag.id}>
              <TagChip name={tag.name} appearance={tagAppearance(tag, categories)} />
              <IconButton
                type="button"
                aria-label={`Retirer le tag ${tag.name} de ce livre`}
                title="Retirer de ce livre"
                onClick={() => void run(() => setBookTag(book.id, tag.id, false))}
              >
                <Icon name="remove" />
              </IconButton>
            </ChipWithRemove>
          ))}
        </Chips>
      )}

      <div>
        <TextButton
          type="button"
          aria-expanded={open}
          onClick={() => {
            setOpen(!open)
            setEditMode(false)
            setEditing(null)
          }}
        >
          {open ? 'Fermer la liste des tags' : '+ Ajouter des tags'}
        </TextButton>
      </div>

      {open && (
        <Panel>
          <PanelTop>
            <Muted>
              {editMode
                ? 'Cliquer sur un tag pour le modifier, ou créer des tags et des catégories.'
                : 'Ouvrir une catégorie, puis cliquer sur un tag pour l’ajouter à ce livre ou le retirer.'}
            </Muted>
            <TextButton
              type="button"
              aria-pressed={editMode}
              onClick={() => {
                setEditMode(!editMode)
                setEditing(null)
              }}
            >
              {editMode ? 'Terminer les modifications' : 'Modifier les tags'}
            </TextButton>
          </PanelTop>

          {sortedCategories.map((category) =>
            renderGroup(
              category.name,
              category,
              tags.filter((t) => t.categoryId === category.id),
            ),
          )}
          {renderGroup(
            'Tags libres',
            undefined,
            tags.filter((t) => t.categoryId === undefined || !knownCategories.has(t.categoryId)),
          )}

          {editMode && (
            <NewCategory>
              <GroupHeading>Nouvelle catégorie</GroupHeading>
              <NameForm
                label="Nom de la catégorie (ex. Ambiance)"
                submitLabel="Créer"
                clearOnSubmit
                check={(name) => checkCategoryName(name, categories)}
                onSubmit={(name) =>
                  void run(() => addTagCategory({ name, color: newColor(), shape: DEFAULT_NEW_TAG_SHAPE }))
                }
              />
            </NewCategory>
          )}
        </Panel>
      )}

      {confirm && (
        <ConfirmDialog message={confirm.message} choices={confirm.choices} onCancel={() => setConfirm(null)} />
      )}
    </Wrapper>
  )
}

// CategoryEditor
// Inputs: category, the category edited; categories, all of them (to
// refuse a name already taken); onSave, called with the new name, color
// and shape; onDelete, called on « Supprimer la catégorie »; onCancel.
// Output: the name field, the color and shape choices, and the buttons.
// Effects: none besides calling the given functions.
function CategoryEditor({
  category,
  categories,
  onSave,
  onDelete,
  onCancel,
}: {
  category: TagCategory
  categories: readonly TagCategory[]
  onSave: (changes: { name: string; color: string; shape: TagShape }) => void
  onDelete: () => void
  onCancel: () => void
}) {
  const [color, setColor] = useState(currentColor(category.color))
  const [shape, setShape] = useState(category.shape)
  return (
    <Editor>
      <ColorShapePicker
        color={color}
        shape={shape}
        onChange={(c, s) => {
          setColor(c)
          setShape(s)
        }}
      />
      <NameForm
        label="Nom de la catégorie"
        initial={category.name}
        submitLabel="Enregistrer"
        check={(name) => checkCategoryName(name, categories, category.id)}
        onSubmit={(name) => onSave({ name, color, shape })}
        onCancel={onCancel}
      />
      <div>
        <TextButton type="button" onClick={onDelete}>
          Supprimer la catégorie
        </TextButton>
      </div>
    </Editor>
  )
}

// TagEditor
// Inputs: tag, the tag edited; free, true for a free tag (which has its
// own color and shape; a tag of a category uses its category's); tags and
// categories, to refuse a name already taken; onSave, called with the
// changes; onDelete, called on « Supprimer le tag »; onCancel.
// Output: the name field, the color and shape choices for a free tag,
// and the buttons.
// Effects: none besides calling the given functions.
function TagEditor({
  tag,
  free,
  tags,
  categories,
  onSave,
  onDelete,
  onCancel,
}: {
  tag: Tag
  free: boolean
  tags: readonly Tag[]
  categories: readonly TagCategory[]
  onSave: (changes: { name: string; color?: string; shape?: TagShape }) => void
  onDelete: () => void
  onCancel: () => void
}) {
  const start = tagAppearance(tag, categories)
  const [color, setColor] = useState(start.color)
  const [shape, setShape] = useState(start.shape)
  return (
    <Editor>
      {free && (
        <ColorShapePicker
          color={color}
          shape={shape}
          onChange={(c, s) => {
            setColor(c)
            setShape(s)
          }}
        />
      )}
      <NameForm
        label="Nom du tag"
        initial={tag.name}
        submitLabel="Enregistrer"
        check={(name) => checkTagName(name, free ? undefined : tag.categoryId, tags, tag.id)}
        onSubmit={(name) => onSave(free ? { name, color, shape } : { name })}
        onCancel={onCancel}
      />
      <div>
        <TextButton type="button" onClick={onDelete}>
          Supprimer le tag
        </TextButton>
      </div>
    </Editor>
  )
}

const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.sm};
`

const Chips = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing.sm};
`

const ChipWithRemove = styled.span`
  display: inline-flex;
  align-items: center;
`

const Muted = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.text.muted};
  font-size: ${({ theme }) => theme.fontSizes.small};
`

const Panel = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.lg};
  padding: ${({ theme }) => theme.spacing.md};
  border: 1px solid ${({ theme }) => theme.line.soft};
  border-radius: ${({ theme }) => theme.radii.control};
`

const PanelTop = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing.sm};
`

const Group = styled.details`
  & > summary {
    cursor: pointer;
    font-weight: ${({ theme }) => theme.fontWeights.bold};
  }

  &[open] > summary {
    margin-bottom: ${({ theme }) => theme.spacing.sm};
  }
`

const GroupBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.sm};
`

const NewCategory = styled.section`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.sm};
`

const GroupHeading = styled.h3`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.xs};
  margin: 0;
  font-size: ${({ theme }) => theme.fontSizes.body};
  font-weight: ${({ theme }) => theme.fontWeights.bold};
`

const Editor = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.sm};
  padding: ${({ theme }) => theme.spacing.md};
  border-radius: ${({ theme }) => theme.radii.control};
  background: ${({ theme }) => theme.surface.hover};
`
