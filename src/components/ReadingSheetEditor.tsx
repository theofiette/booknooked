import { useState, type ReactNode } from 'react'
import styled, { useTheme } from 'styled-components'
import { editReadingSheet } from '../db/books'
import {
  addCustomSection,
  addQuote,
  BUILT_IN_SECTION_TITLES,
  moveSection,
  orderedSections,
  removeCustomSection,
  removeQuote,
  updateCustomSection,
  updateQuote,
  type SheetSection,
} from '../domain/readingSheet'
import { tagAppearance } from '../domain/tagAppearance'
import type { Book, ReadingSheet, Tag, TagCategory } from '../domain/types'
import { AutoSaveTextArea } from './AutoSaveTextArea'
import { Button, TextButton } from './Button'
import { ConfirmDialog, type ConfirmChoice } from './ConfirmDialog'
import { TextArea } from './Field'
import { IconButton } from './IconButton'
import { NameForm } from './NameForm'
import { TagChip } from './TagChip'

/** A confirmation waiting for the user's answer. */
interface PendingConfirm {
  message: string
  choice: ConfirmChoice
}

// ReadingSheetEditor
// Inputs: book, the book whose sheet is shown (kept up to date by the
// page's live query); tags and categories, to recall the book's tags;
// onError, called with a French message when a save fails.
// Output: the reading sheet, section by section in the user's order:
// « Mon avis », « Mon résumé », « Citations », « Tags » (a reminder of the
// book's tags) and her own sections. Texts save by themselves; each
// section moves up or down with ↑ ↓; her own sections can be renamed and
// deleted, and a form at the bottom adds one. Every deletion asks first.
// Effects: database (the book's reading sheet).
export function ReadingSheetEditor({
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
  const [renaming, setRenaming] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<PendingConfirm | null>(null)
  const sections = orderedSections(book.sheet)

  // edit
  // In: a function that builds the new sheet from the saved one.
  // Out: nothing. Effects: database; reports a French message on failure.
  function edit(change: (sheet: ReadingSheet) => ReadingSheet) {
    editReadingSheet(book.id, change).catch((error: unknown) => {
      console.error('Could not save the reading sheet', error)
      onError('La fiche de lecture n’a pas pu être enregistrée. Réessaie.')
    })
  }

  // sectionKey
  // In: a section. Out: its key in the order (built-in key or custom id).
  // Effects: none.
  function sectionKey(section: SheetSection): string {
    return section.kind === 'builtIn' ? section.key : section.section.id
  }

  // renderBody
  // In: a section. Out: its content (text field, quotes or tags).
  // Effects: none (the returned elements save when used).
  function renderBody(section: SheetSection): ReactNode {
    if (section.kind === 'custom') {
      const { id, title, content } = section.section
      return (
        <AutoSaveTextArea
          label={title}
          value={content}
          onSave={(text) => edit((sheet) => updateCustomSection(sheet, id, { content: text }))}
        />
      )
    }
    switch (section.key) {
      case 'review':
        return (
          <AutoSaveTextArea
            label="Mon avis"
            value={book.sheet.review}
            placeholder="Ce que tu as pensé du livre…"
            onSave={(text) => edit((sheet) => ({ ...sheet, review: text }))}
          />
        )
      case 'summary':
        return (
          <AutoSaveTextArea
            label="Mon résumé"
            value={book.sheet.summary}
            placeholder="L’histoire racontée avec tes mots…"
            onSave={(text) => edit((sheet) => ({ ...sheet, summary: text }))}
          />
        )
      case 'quotes':
        return (
          <QuoteList
            book={book}
            onAdd={(text) => edit((sheet) => addQuote(sheet, text, crypto.randomUUID()))}
            onUpdate={(id, text) => edit((sheet) => updateQuote(sheet, id, text))}
            onRemove={(id) =>
              setConfirm({
                message: 'Supprimer cette citation ?',
                choice: {
                  label: 'Supprimer',
                  onChoose: () => {
                    setConfirm(null)
                    edit((sheet) => removeQuote(sheet, id))
                  },
                },
              })
            }
          />
        )
      case 'tags': {
        const bookTags = book.tagIds
          .map((id) => tags.find((t) => t.id === id))
          .filter((t): t is Tag => t !== undefined)
        return bookTags.length === 0 ? (
          <Muted>Aucun tag : ajoute-les dans la partie « Tags » plus haut.</Muted>
        ) : (
          <Chips>
            {bookTags.map((tag) => (
              <TagChip key={tag.id} name={tag.name} appearance={tagAppearance(tag, categories)} />
            ))}
          </Chips>
        )
      }
    }
  }

  return (
    <Wrapper>
      {sections.map((section, index) => {
        const key = sectionKey(section)
        const title = section.kind === 'builtIn' ? BUILT_IN_SECTION_TITLES[section.key] : section.section.title
        return (
          <Section key={key} aria-label={title}>
            {section.kind === 'custom' && renaming === key ? (
              <NameForm
                label="Titre de la section"
                initial={title}
                submitLabel="Enregistrer"
                check={(name) => (name.trim() === '' ? 'empty' : undefined)}
                onSubmit={(name) => {
                  setRenaming(null)
                  edit((sheet) => updateCustomSection(sheet, key, { title: name }))
                }}
                onCancel={() => setRenaming(null)}
              />
            ) : (
              <Heading>
                <HeadingText>{title}</HeadingText>
                <IconButton
                  type="button"
                  aria-label={`Monter la section ${title}`}
                  title="Monter"
                  disabled={index === 0}
                  onClick={() => edit((sheet) => moveSection(sheet, key, 'up'))}
                >
                  {theme.icons.moveUp}
                </IconButton>
                <IconButton
                  type="button"
                  aria-label={`Descendre la section ${title}`}
                  title="Descendre"
                  disabled={index === sections.length - 1}
                  onClick={() => edit((sheet) => moveSection(sheet, key, 'down'))}
                >
                  {theme.icons.moveDown}
                </IconButton>
                {section.kind === 'custom' && (
                  <>
                    <IconButton
                      type="button"
                      aria-label={`Renommer la section ${title}`}
                      title="Renommer"
                      onClick={() => setRenaming(key)}
                    >
                      {theme.icons.edit}
                    </IconButton>
                    <IconButton
                      type="button"
                      aria-label={`Supprimer la section ${title}`}
                      title="Supprimer"
                      onClick={() =>
                        setConfirm({
                          message: `Supprimer la section « ${title} » et son texte ?`,
                          choice: {
                            label: 'Supprimer',
                            onChoose: () => {
                              setConfirm(null)
                              edit((sheet) => removeCustomSection(sheet, key))
                            },
                          },
                        })
                      }
                    >
                      {theme.icons.remove}
                    </IconButton>
                  </>
                )}
              </Heading>
            )}
            {renderBody(section)}
          </Section>
        )
      })}

      <Section aria-label="Nouvelle section">
        <Heading>
          <HeadingText>Nouvelle section</HeadingText>
        </Heading>
        <NameForm
          label="Titre de la section (ex. Personnages)"
          submitLabel="Ajouter"
          clearOnSubmit
          check={(name) => (name.trim() === '' ? 'empty' : undefined)}
          onSubmit={(name) => edit((sheet) => addCustomSection(sheet, name, crypto.randomUUID()))}
        />
      </Section>

      {confirm && (
        <ConfirmDialog message={confirm.message} choices={[confirm.choice]} onCancel={() => setConfirm(null)} />
      )}
    </Wrapper>
  )
}

// QuoteList
// Inputs: book, whose quotes are listed; onAdd, onUpdate and onRemove,
// called to add a quote, change its text, or ask to delete it.
// Output: the quotes, each with ✎ (edit in place) and × (delete), then a
// field and « Ajouter la citation ».
// Effects: none besides calling the given functions.
function QuoteList({
  book,
  onAdd,
  onUpdate,
  onRemove,
}: {
  book: Book
  onAdd: (text: string) => void
  onUpdate: (id: string, text: string) => void
  onRemove: (id: string) => void
}) {
  const theme = useTheme()
  const [draft, setDraft] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editText, setEditText] = useState('')

  return (
    <QuoteColumn>
      {book.sheet.quotes.length === 0 && <Muted>Aucune citation pour l’instant.</Muted>}
      {book.sheet.quotes.map((quote) =>
        editingId === quote.id ? (
          <QuoteColumn key={quote.id}>
            <TextArea aria-label="Texte de la citation" value={editText} onChange={(e) => setEditText(e.target.value)} />
            <Actions>
              <TextButton type="button" onClick={() => setEditingId(null)}>
                Annuler
              </TextButton>
              <Button
                type="button"
                disabled={editText.trim() === ''}
                onClick={() => {
                  onUpdate(quote.id, editText)
                  setEditingId(null)
                }}
              >
                Enregistrer
              </Button>
            </Actions>
          </QuoteColumn>
        ) : (
          <QuoteRow key={quote.id}>
            <Quote>{quote.text}</Quote>
            <IconButton
              type="button"
              aria-label="Modifier la citation"
              title="Modifier"
              onClick={() => {
                setEditingId(quote.id)
                setEditText(quote.text)
              }}
            >
              {theme.icons.edit}
            </IconButton>
            <IconButton type="button" aria-label="Supprimer la citation" title="Supprimer" onClick={() => onRemove(quote.id)}>
              {theme.icons.remove}
            </IconButton>
          </QuoteRow>
        ),
      )}
      <TextArea
        aria-label="Nouvelle citation"
        placeholder="Nouvelle citation…"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
      />
      <Actions>
        <Button
          type="button"
          disabled={draft.trim() === ''}
          onClick={() => {
            onAdd(draft)
            setDraft('')
          }}
        >
          Ajouter la citation
        </Button>
      </Actions>
    </QuoteColumn>
  )
}

const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.lg};
`

const Section = styled.section`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.sm};
`

const Heading = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.xs};
`

const HeadingText = styled.h3`
  margin: 0;
  overflow-wrap: anywhere;
  font-size: ${({ theme }) => theme.fontSizes.body};
  font-weight: ${({ theme }) => theme.fontWeights.bold};
`

const Muted = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: ${({ theme }) => theme.fontSizes.small};
`

const Chips = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing.xs};
`

const QuoteColumn = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.sm};
`

const QuoteRow = styled.div`
  display: flex;
  align-items: flex-start;
  gap: ${({ theme }) => theme.spacing.xs};
`

// A quote keeps its line breaks.
const Quote = styled.blockquote`
  flex: 1;
  margin: 0;
  padding-left: ${({ theme }) => theme.spacing.md};
  border-left: ${({ theme }) => theme.layout.quoteBorderWidth} solid ${({ theme }) => theme.colors.border};
  overflow-wrap: anywhere;
  white-space: pre-line;
`

const Actions = styled.div`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: ${({ theme }) => theme.spacing.md};
`
