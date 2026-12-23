import { useRef, useState, type ReactNode } from 'react'
import styled, { useTheme } from 'styled-components'
import { editReadingSheet, setBookTag } from '../db/books'
import { addImage, deleteImage } from '../db/images'
import {
  addCustomSection,
  addQuote,
  BUILT_IN_SECTION_TITLES,
  orderedSections,
  removeBuiltInSection,
  removeCustomSection,
  removeQuote,
  restoreBuiltInSection,
  setImageCaption,
  updateCustomSection,
  updateQuote,
  type SheetSection,
} from '../domain/readingSheet'
import { setLook, stickerKey } from '../domain/sheetLayout'
import { tagAppearance } from '../domain/tagAppearance'
import type { Book, BuiltInSection, PaperKind, ReadingSheet, Tag, TagCategory } from '../domain/types'
import { useImages } from '../hooks/useImages'
import { preparePicture, UnreadablePictureError } from '../services/pictures'
import { AutoSaveTextArea } from './AutoSaveTextArea'
import { BookTagsEditor } from './BookTagsEditor'
import { Button, TextButton } from './Button'
import { ColorSwatches } from './ColorSwatches'
import { ConfirmDialog, type ConfirmChoice } from './ConfirmDialog'
import { Fastening } from './Fastening'
import { TextArea } from './Field'
import { Icon } from './Icon'
import { IconButton } from './IconButton'
import { NameForm } from './NameForm'
import { NotebookPaper, PaperHeading } from './Notebook'
import { PaperChoice } from './PaperChoice'
import { PANEL_BUTTON, PaperPanel, placePanel, type PanelPlace } from './PaperPanel'
import { SheetBoard, type BoardPiece } from './SheetBoard'
import { TagChip } from './TagChip'

/** Usual paper of each built-in section; the user's own ones are plain and pastel. */
const SECTION_PAPERS: Readonly<Record<BuiltInSection, PaperKind>> = {
  review: 'ruled',
  quotes: 'kraft',
}

/** A confirmation waiting for the user's answer. */
interface PendingConfirm {
  message: string
  choice: ConfirmChoice
}

/** The panel opened by the buttons above the page, if any. */
type OpenPanel = 'section' | 'tags' | null

// ReadingSheetEditor
// Inputs: book, the book whose sheet is shown (kept up to date by the
// page's live query); tags and categories, for the book's tags; onError,
// called with a French message when a save fails.
// Output: buttons that add a section, a picture or tags, then the page of
// the notebook (see SheetBoard), where everything is moved freely:
// - the papers: « Avis », « Citations » and the user's own sections, which
//   she can rename. All can be deleted; « + Section » also puts back
//   « Avis » and « Citations ». Texts save by themselves; the paper and
//   its color can be chosen;
// - the pictures, with an optional caption;
// - the book's tags, as stickers.
// A click on what holds a paper or a picture (tape, ribbon, pin) changes
// it. Every deletion asks first, except taking a tag off the book.
// Effects: database (the book's reading sheet, pictures and tags).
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
  const pictures = useImages(book.id)
  const fileInput = useRef<HTMLInputElement>(null)
  const [panel, setPanel] = useState<OpenPanel>(null)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [choosing, setChoosing] = useState<{ key: string; place: PanelPlace } | null>(null)
  const [adding, setAdding] = useState(false)
  // Last piece added: the page scrolls to it.
  const [added, setAdded] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<PendingConfirm | null>(null)
  const { sheet } = book
  const customIds = sheet.customSections.map((s) => s.id)

  // edit
  // In: a function that builds the new sheet from the saved one.
  // Out: nothing. Effects: database; reports a French message on failure.
  function edit(change: (sheet: ReadingSheet) => ReadingSheet) {
    editReadingSheet(book.id, change).catch((error: unknown) => {
      console.error('Could not save the reading sheet', error)
      onError('La fiche de lecture n’a pas pu être enregistrée. Réessayer.')
    })
  }

  // addPicture
  // In: the file chosen by the user. Out: nothing. Effects: database (the
  // picture, made smaller, and the sheet); reports a French message on
  // failure.
  async function addPicture(file: File) {
    setAdding(true)
    try {
      setAdded(await addImage(book.id, await preparePicture(file)))
    } catch (error) {
      console.error('Could not add the picture', error)
      onError(
        error instanceof UnreadablePictureError
          ? 'Ce fichier n’est pas une image lisible par le navigateur.'
          : 'L’image n’a pas pu être ajoutée. Réessayer.',
      )
    } finally {
      setAdding(false)
    }
  }

  // ask
  // In: the question and what to do on « Supprimer ». Out: nothing.
  // Effects: opens the confirmation.
  function ask(message: string, onDelete: () => void) {
    setConfirm({
      message,
      choice: {
        label: 'Supprimer',
        onChoose: () => {
          setConfirm(null)
          onDelete()
        },
      },
    })
  }

  // removeTag
  // In: a tag of the book. Out: nothing. Effects: database: takes it off
  // the book; reports a French message on failure.
  function removeTag(tag: Tag) {
    setBookTag(book.id, tag.id, false).catch((error: unknown) => {
      console.error('Could not remove the tag', error)
      onError('La modification des tags a échoué. Réessayer.')
    })
  }

  // renderFastening
  // In: the key of a piece and the rank that gives its side. Out: what
  // holds it. Effects: none (saves the next one when clicked).
  function renderFastening(key: string, position: number) {
    return (
      <Fastening
        fastener={sheet.looks?.[key]?.fastener ?? 'tape'}
        position={position}
        onChange={(fastener) => edit((s) => setLook(s, key, { fastener }))}
      />
    )
  }

  // renderText
  // In: a section. Out: its content (text field or quotes).
  // Effects: none (the returned elements save when used).
  function renderText(section: SheetSection): ReactNode {
    if (section.kind === 'custom') {
      const { id, title, content } = section.section
      return (
        <AutoSaveTextArea
          label={title}
          value={content}
          onSave={(text) => edit((s) => updateCustomSection(s, id, { content: text }))}
        />
      )
    }
    if (section.key === 'quotes') {
      return (
        <QuoteList
          book={book}
          onAdd={(text) => edit((s) => addQuote(s, text, crypto.randomUUID()))}
          onUpdate={(id, text) => edit((s) => updateQuote(s, id, text))}
          onRemove={(id) => ask('Supprimer cette citation ?', () => edit((s) => removeQuote(s, id)))}
        />
      )
    }
    return (
      <AutoSaveTextArea
        label={BUILT_IN_SECTION_TITLES.review}
        value={sheet.review}
        onSave={(text) => edit((s) => ({ ...s, review: text }))}
      />
    )
  }

  const papers = orderedSections(sheet).map((section, position): BoardPiece => {
    const key = section.kind === 'builtIn' ? section.key : section.section.id
    const title = section.kind === 'builtIn' ? BUILT_IN_SECTION_TITLES[section.key] : section.section.title
    const color = sheet.looks?.[key]?.color
    const usual: PaperKind = section.kind === 'builtIn' ? SECTION_PAPERS[section.key] : 'tint'
    const paper = sheet.looks?.[key]?.paper ?? usual
    return {
      key,
      kind: 'paper',
      label: title,
      content: (
        <>
          {renderFastening(key, position)}
          <NotebookPaper
            kind={paper}
            color={color}
            tint={section.kind === 'custom' ? customIds.indexOf(key) : undefined}
          >
            {renaming === key ? (
              <NameForm
                label="Titre de la section"
                initial={title}
                submitLabel="Enregistrer"
                check={(name) => (name.trim() === '' ? 'empty' : undefined)}
                onSubmit={(name) => {
                  setRenaming(null)
                  edit((s) => updateCustomSection(s, key, { title: name }))
                }}
                onCancel={() => setRenaming(null)}
              />
            ) : (
              <Heading>
                <PaperHeading>{title}</PaperHeading>
                <PieceButtons>
                  <IconButton
                    type="button"
                    aria-label={`Changer le papier de ${title}`}
                    title="Papier"
                    aria-expanded={choosing?.key === key}
                    {...PANEL_BUTTON}
                    onClick={(e) =>
                      setChoosing(
                        choosing?.key === key
                          ? null
                          : { key, place: placePanel(e.currentTarget, theme.layout.paperPanelWidth) },
                      )
                    }
                  >
                    <Icon name="color" />
                  </IconButton>
                  {section.kind === 'custom' && (
                    <IconButton
                      type="button"
                      aria-label={`Renommer la section ${title}`}
                      title="Renommer"
                      onClick={() => setRenaming(key)}
                    >
                      <Icon name="edit" />
                    </IconButton>
                  )}
                  <IconButton
                    type="button"
                    aria-label={`Supprimer la section ${title}`}
                    title="Supprimer"
                    onClick={() =>
                      ask(`Supprimer la section « ${title} » et son texte ?`, () =>
                        edit((s) =>
                          section.kind === 'builtIn' ? removeBuiltInSection(s, section.key) : removeCustomSection(s, key),
                        ),
                      )
                    }
                  >
                    <Icon name="remove" />
                  </IconButton>
                </PieceButtons>
              </Heading>
            )}
            {renderText(section)}
          </NotebookPaper>
          {/* Beside the paper, not inside: its torn or notched edges would cut the panel. */}
          {choosing?.key === key && (
            <PaperPanel place={choosing.place} onClose={() => setChoosing(null)}>
              <PaperChoice chosen={paper} onChoose={(kind) => edit((s) => setLook(s, key, { paper: kind }))} />
              <ColorSwatches
                colors={theme.paper.colors}
                chosen={color}
                onChoose={(chosen) => edit((s) => setLook(s, key, { color: chosen }))}
              />
            </PaperPanel>
          )}
        </>
      ),
    }
  })

  const photos = (sheet.images ?? []).map((image, index): BoardPiece => {
    const label = image.caption || `Image ${index + 1}`
    return {
      key: image.id,
      kind: 'picture',
      label,
      content: (
        <>
          {renderFastening(image.id, index)}
          <Photo>
            {/* Not draggable: the browser's own image drag would start instead. */}
            <img src={pictures.get(image.id)} alt={image.caption} draggable={false} />
            <Heading>
              <Caption
                aria-label={`Légende de ${label}`}
                placeholder="Légende"
                defaultValue={image.caption}
                onBlur={(e) => {
                  const caption = e.target.value.trim()
                  if (caption !== image.caption) {
                    edit((s) => setImageCaption(s, image.id, caption))
                  }
                }}
              />
              <PieceButtons>
                <IconButton
                  type="button"
                  aria-label={`Supprimer ${label}`}
                  title="Supprimer"
                  onClick={() =>
                    ask('Supprimer cette image ?', () => {
                      deleteImage(book.id, image.id).catch((error: unknown) => {
                        console.error('Could not delete the picture', error)
                        onError('L’image n’a pas pu être supprimée. Réessayer.')
                      })
                    })
                  }
                >
                  <Icon name="remove" />
                </IconButton>
              </PieceButtons>
            </Heading>
          </Photo>
        </>
      ),
    }
  })

  const stickers = book.tagIds
    .map((id) => tags.find((t) => t.id === id))
    .filter((t): t is Tag => t !== undefined)
    .map(
      (tag): BoardPiece => ({
        key: stickerKey(tag.id),
        kind: 'sticker',
        label: `le tag ${tag.name}`,
        content: (
          <Sticker>
            <TagChip name={tag.name} appearance={tagAppearance(tag, categories)} />
            <StickerButtons>
              <IconButton
                type="button"
                aria-label={`Retirer le tag ${tag.name} de ce livre`}
                title="Retirer de ce livre"
                onClick={() => removeTag(tag)}
              >
                <Icon name="remove" />
              </IconButton>
            </StickerButtons>
          </Sticker>
        ),
      }),
    )

  // toggle
  // In: a panel. Out: nothing. Effects: opens it, or closes it.
  function toggle(name: Exclude<OpenPanel, null>) {
    setPanel(panel === name ? null : name)
  }

  return (
    <>
      <Toolbar>
        <TextButton type="button" aria-expanded={panel === 'section'} onClick={() => toggle('section')}>
          + Section
        </TextButton>
        <TextButton type="button" disabled={adding} onClick={() => fileInput.current?.click()}>
          + Image
        </TextButton>
        <TextButton type="button" aria-expanded={panel === 'tags'} onClick={() => toggle('tags')}>
          {panel === 'tags' ? 'Fermer la liste des tags' : '+ Tags'}
        </TextButton>
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0]
            // Lets the user pick the same file again.
            e.target.value = ''
            if (file) {
              void addPicture(file)
            }
          }}
        />
      </Toolbar>
      {panel === 'section' && (
        <PanelSpace>
          <NameForm
            label="Titre de la section (ex. Personnages)"
            submitLabel="Ajouter"
            check={(name) => (name.trim() === '' ? 'empty' : undefined)}
            onSubmit={(name) => {
              const id = crypto.randomUUID()
              setPanel(null)
              setAdded(id)
              edit((s) => addCustomSection(s, name, id))
            }}
            onCancel={() => setPanel(null)}
          />
          <RemovedSections>
            {sheet.removedSections?.map((key) => (
              <TextButton
                key={key}
                type="button"
                onClick={() => {
                  setPanel(null)
                  setAdded(key)
                  edit((s) => restoreBuiltInSection(s, key))
                }}
              >
                Remettre « {BUILT_IN_SECTION_TITLES[key]} »
              </TextButton>
            ))}
          </RemovedSections>
        </PanelSpace>
      )}
      {panel === 'tags' && (
        <PanelSpace>
          <BookTagsEditor book={book} tags={tags} categories={categories} onError={onError} />
        </PanelSpace>
      )}

      <SheetBoard sheet={sheet} pieces={[...papers, ...photos, ...stickers]} added={added} onSave={edit} />

      {confirm && (
        <ConfirmDialog message={confirm.message} choices={[confirm.choice]} onCancel={() => setConfirm(null)} />
      )}
    </>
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
              <Icon name="edit" />
            </IconButton>
            <IconButton type="button" aria-label="Supprimer la citation" title="Supprimer" onClick={() => onRemove(quote.id)}>
              <Icon name="remove" />
            </IconButton>
          </QuoteRow>
        ),
      )}
      <TextArea
        aria-label="Nouvelle citation"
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

const Toolbar = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing.sm} ${({ theme }) => theme.spacing.lg};
  margin-bottom: ${({ theme }) => theme.spacing.lg};
`

const PanelSpace = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.sm};
  margin-bottom: ${({ theme }) => theme.spacing.lg};
`

const RemovedSections = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing.md};
`

const Photo = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.xs};
  padding: ${({ theme }) => theme.layout.photoPadding};
  background: ${({ theme }) => theme.paper.photo};

  & > img {
    display: block;
    width: 100%;
  }
`

// Written directly on the border of the picture.
const Caption = styled.input`
  flex: 1;
  min-width: 0;
  padding: 0;
  border: none;
  background: none;
  color: inherit;
  font: inherit;
  font-size: ${({ theme }) => theme.fontSizes.small};
`

const Sticker = styled.div`
  position: relative;
`

// Buttons of a piece, over its content: they only show while the pointer
// or the keyboard is on the piece, so that the papers stay clean.
const PieceButtons = styled.span`
  position: absolute;
  z-index: 1;
  top: 0;
  right: 0;
  display: flex;
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.surface.windowSolid};
  opacity: 0;
  pointer-events: none;

  [data-piece]:hover > * &,
  [data-piece]:focus-visible > * &,
  [data-piece]:has(:focus-visible) > * & {
    opacity: 1;
    pointer-events: auto;
  }
`

const StickerButtons = styled(PieceButtons)`
  top: 100%;
`

const Heading = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.xs};
`

const Muted = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.paper.muted};
  font-size: ${({ theme }) => theme.fontSizes.small};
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
  overflow-wrap: anywhere;
  white-space: pre-line;
`

const Actions = styled.div`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: ${({ theme }) => theme.spacing.md};
`
