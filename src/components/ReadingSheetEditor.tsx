import { useRef, useState, type ReactNode } from 'react'
import styled, { useTheme } from 'styled-components'
import { editReadingSheet, setBookTag } from '../db/books'
import { addImage, deleteImage } from '../db/images'
import {
  addBlock,
  addPaper,
  blockPlaces,
  missingPapers,
  placeBlocks,
  removeBlock,
  removePaper,
  renamePaper,
  SECTION_PAPERS,
  setBlockText,
  setImageCaption,
} from '../domain/readingSheet'
import { currentFastener, placeNewPiece, removePlace, setLook, setPlaces, stickerKey, type PageSpot } from '../domain/sheetLayout'
import { tagAppearance } from '../domain/tagAppearance'
import type { Book, PaperKind, ReadingSheet, SheetPaper, Tag, TagCategory } from '../domain/types'
import { useAutoSave } from '../hooks/useAutoSave'
import { useImages } from '../hooks/useImages'
import { dropDraft, keepDraft, type Draft } from '../services/drafts'
import { preparePicture, UnreadablePictureError } from '../services/pictures'
import { AutoSaveTextArea } from './AutoSaveTextArea'
import { BookTagsEditor } from './BookTagsEditor'
import { ColorSwatches } from './ColorSwatches'
import { ConfirmDialog, type ConfirmChoice } from './ConfirmDialog'
import { Fastening } from './Fastening'
import { FloatingPanel, type WindowPoint } from './FloatingPanel'
import { FreeBoard, type BoardPiece } from './FreeBoard'
import { Icon } from './Icon'
import { IconButton } from './IconButton'
import { NameForm } from './NameForm'
import { NotebookPaper, PaperHeading } from './Notebook'
import { PaperChoice } from './PaperChoice'
import { PANEL_BUTTON, PaperPanel, placePanel, type PanelPlace } from './PaperPanel'
import { TagChip } from './TagChip'

/** A confirmation waiting for the user's answer. */
interface PendingConfirm {
  message: string
  choice: ConfirmChoice
}

/** The menu opened by a click on an empty place of the page. */
interface PageMenu {
  step: 'choice' | 'section' | 'tags'
  spot: PageSpot // where the new piece goes
  at: WindowPoint // where the menu is
}

// ReadingSheetEditor
// Inputs: book, the book whose sheet is shown (kept up to date by the
// page's live query); tags and categories, for the book's tags; onError,
// called with a French message when a save fails.
// Output: the page of the notebook (see FreeBoard), where everything is moved freely:
// - the papers, « Avis », « Citations » and the user's own ones, which all
//   work the same way: they can be renamed and deleted, their paper and
//   color can be chosen, and « + Texte » adds a block of text. The blocks
//   are moved and resized on their paper, and save by themselves;
//   « + Section » also puts back « Avis » and « Citations »;
// - the pictures, with an optional caption;
// - the book's tags, as stickers.
// The papers, the texts and the pictures are turned by their bottom left corner.
// A click on what holds a paper or a picture (tape, pin, clip…) changes
// it. A click on an empty place opens a small menu that adds a section or
// a picture there, or tags above the page. Every deletion asks first, except taking a tag off the book.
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
  // Where the picture being chosen will go.
  const pictureSpot = useRef<PageSpot | null>(null)
  const [menu, setMenu] = useState<PageMenu | null>(null)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [choosing, setChoosing] = useState<{ key: string; place: PanelPlace } | null>(null)
  const [adding, setAdding] = useState(false)
  // Last piece added: the page scrolls to it.
  const [added, setAdded] = useState<string | null>(null)
  // Last block of text added: it takes the focus.
  const [addedBlock, setAddedBlock] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<PendingConfirm | null>(null)
  const { sheet } = book
  const ownIds = sheet.papers.map((p) => p.id).filter((id) => SECTION_PAPERS[id] === undefined)

  // edit
  // In: a function that builds the new sheet from the saved one.
  // Out: nothing. Effects: database; reports a French message on failure.
  function edit(change: (sheet: ReadingSheet) => ReadingSheet) {
    editReadingSheet(book.id, change).catch(reportFailure)
  }

  // reportFailure
  // In: why the sheet was not saved. Out: nothing. Effects: writes it in
  // the console; reports a French message.
  function reportFailure(error: unknown) {
    console.error('Could not save the reading sheet', error)
    onError('La fiche de lecture n’a pas pu être enregistrée. Réessayer.')
  }

  // saveText
  // In: the ids of a paper and of its block, and the text. Out: nothing.
  // Effects: database; then erases the draft of this text (localStorage),
  // which stays if the save fails, for the next launch.
  function saveText(paperId: string, blockId: string, text: string) {
    editReadingSheet(book.id, (s) => setBlockText(s, paperId, blockId, text)).then(
      () => dropDraft({ bookId: book.id, paperId, blockId, text }),
      reportFailure,
    )
  }

  // saveCaption
  // In: the id of a picture and its caption as typed. Out: nothing. Effects:
  // like saveText.
  function saveCaption(imageId: string, text: string) {
    editReadingSheet(book.id, (s) => setImageCaption(s, imageId, text.trim())).then(
      () => dropDraft({ bookId: book.id, captionOf: imageId, text }),
      reportFailure,
    )
  }

  // addPicture
  // In: the file chosen by the user and its place on the page. Out:
  // nothing. Effects: database (the picture, made smaller, and the sheet);
  // reports a French message on failure.
  async function addPicture(file: File, spot: PageSpot) {
    setAdding(true)
    try {
      const picture = await preparePicture(file)
      setAdded(await addImage(book.id, picture, (s, id) => placeNewPiece(s, id, spot, theme.layout.newPieceWidth)))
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

  // addSection
  // In: its title, its id and its place on the page. Out: nothing.
  // Effects: closes the menu; database (the sheet).
  function addSection(title: string, id: string, spot: PageSpot) {
    setMenu(null)
    setAdded(id)
    edit((s) => placeNewPiece(addPaper(s, title, id), id, spot, theme.layout.newPieceWidth))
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
        fastener={currentFastener(sheet.looks?.[key]?.fastener)}
        position={position}
        onChange={(fastener) => edit((s) => setLook(s, key, { fastener }))}
      />
    )
  }

  // renderBlocks
  // In: a paper and its kind. Out: its blocks of text, placed freely on it.
  // Effects: none (the returned elements save when used).
  function renderBlocks({ id, title, blocks }: SheetPaper, kind: PaperKind): ReactNode {
    const texts = blocks.map((block, index): BoardPiece => {
      const label = `Texte ${index + 1} de ${title}`
      return {
        key: block.id,
        kind: 'text',
        label,
        content: (
          <>
            <AutoSaveTextArea
              label={label}
              value={block.text}
              short={blocks.length > 1}
              autoFocus={block.id === addedBlock}
              onDraft={(text) => keepDraft({ bookId: book.id, paperId: id, blockId: block.id, text })}
              onSave={(text) => saveText(id, block.id, text)}
            />
            <BlockButtons>
              <IconButton
                type="button"
                aria-label={`Supprimer : ${label}`}
                title="Supprimer ce texte"
                onClick={() => ask('Supprimer ce texte ?', () => edit((s) => removeBlock(s, id, block.id)))}
              >
                <Icon name="remove" />
              </IconButton>
            </BlockButtons>
          </>
        ),
      }
    })
    return (
      <FreeBoard
        source={blocks}
        saved={blockPlaces(blocks)}
        pieces={texts}
        lineHeight={kind === 'ruled' ? theme.layout.ruledLine : undefined}
        onPlace={(places) => edit((s) => placeBlocks(s, id, places))}
      />
    )
  }

  const papers = sheet.papers.map((section, position): BoardPiece => {
    const { id: key, title } = section
    const color = sheet.looks?.[key]?.color
    const paper = sheet.looks?.[key]?.paper ?? SECTION_PAPERS[key] ?? 'tint'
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
            tint={ownIds.includes(key) ? ownIds.indexOf(key) : undefined}
          >
            {renaming === key ? (
              <NameForm
                label="Titre de la section"
                initial={title}
                submitLabel="Enregistrer"
                check={(name) => (name.trim() === '' ? 'empty' : undefined)}
                onSubmit={(name) => {
                  setRenaming(null)
                  edit((s) => renamePaper(s, key, name))
                }}
                onCancel={() => setRenaming(null)}
              />
            ) : (
              <Heading>
                <PaperHeading>{title}</PaperHeading>
                <PieceButtons>
                  <AddText
                    type="button"
                    aria-label={`Ajouter un texte dans ${title}`}
                    onClick={() => {
                      const id = crypto.randomUUID()
                      setAddedBlock(id)
                      edit((s) => addBlock(s, key, id))
                    }}
                  >
                    + Texte
                  </AddText>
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
                          : { key, place: placePanel(e.currentTarget, theme.layout.paperPanelWidth, sheet.places?.[key]?.angle) },
                      )
                    }
                  >
                    <Icon name="color" />
                  </IconButton>
                  <IconButton
                    type="button"
                    aria-label={`Renommer la section ${title}`}
                    title="Renommer"
                    onClick={() => setRenaming(key)}
                  >
                    <Icon name="edit" />
                  </IconButton>
                  <IconButton
                    type="button"
                    aria-label={`Supprimer la section ${title}`}
                    title="Supprimer"
                    onClick={() =>
                      ask(`Supprimer la section « ${title} » et ses textes ?`, () => edit((s) => removePaper(s, key)))
                    }
                  >
                    <Icon name="remove" />
                  </IconButton>
                </PieceButtons>
              </Heading>
            )}
            {renderBlocks(section, paper)}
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
              <CaptionField
                label={`Légende de ${label}`}
                value={image.caption}
                draftOf={(text) => ({ bookId: book.id, captionOf: image.id, text })}
                onSave={(text) => saveCaption(image.id, text)}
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

  // renderMenu
  // In: the open menu. Out: its content: the three choices, the form of a
  // new section, or the tags. Effects: none (the returned elements act when
  // used).
  function renderMenu(current: PageMenu): ReactNode {
    const { step, spot } = current
    if (step === 'tags') {
      return <BookTagsEditor book={book} tags={tags} categories={categories} onError={onError} />
    }
    if (step === 'section') {
      return (
        <MenuColumn>
          <NameForm
            label="Titre de la section (ex. Personnages)"
            submitLabel="Ajouter"
            check={(name) => (name.trim() === '' ? 'empty' : undefined)}
            onSubmit={(name) => addSection(name, crypto.randomUUID(), spot)}
            onCancel={() => setMenu(null)}
          />
          {missingPapers(sheet).map(({ id, title }) => (
            <MenuItem key={id} type="button" onClick={() => addSection(title, id, spot)}>
              Remettre « {title} »
            </MenuItem>
          ))}
        </MenuColumn>
      )
    }
    return (
      <MenuColumn>
        <MenuItem type="button" onClick={() => setMenu({ ...current, step: 'section' })}>
          + Section
        </MenuItem>
        <MenuItem
          type="button"
          disabled={adding}
          onClick={() => {
            pictureSpot.current = spot
            setMenu(null)
            fileInput.current?.click()
          }}
        >
          + Image
        </MenuItem>
        <MenuItem type="button" onClick={() => setMenu({ ...current, step: 'tags' })}>
          + Tags
        </MenuItem>
      </MenuColumn>
    )
  }

  return (
    <>
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          // Lets the user pick the same file again.
          e.target.value = ''
          if (file && pictureSpot.current) {
            void addPicture(file, pictureSpot.current)
          }
        }}
      />
      <FreeBoard
        source={sheet}
        saved={sheet.places}
        pieces={[...papers, ...photos, ...stickers]}
        added={added}
        onPlace={(places) => edit((s) => setPlaces(s, places))}
        onUnstick={(key) => edit((s) => removePlace(s, key))}
        onEmptyClick={(spot, at) => setMenu({ step: 'choice', spot, at })}
      />

      {menu && (
        <FloatingPanel key={menu.step} at={menu.at} label="Ajouter sur la page" onClose={() => setMenu(null)}>
          {renderMenu(menu)}
        </FloatingPanel>
      )}

      {confirm && (
        <ConfirmDialog message={confirm.message} choices={[confirm.choice]} onCancel={() => setConfirm(null)} />
      )}
    </>
  )
}

// CaptionField
// Inputs: label, its name for screen readers; value, the saved caption (read
// once); draftOf, which makes the draft of a text; onSave, called with the text
// to save.
// Output: the caption, written on the border of the picture; it saves by
// itself, like the texts of the papers.
// Effects: localStorage (keeps the draft); calls onSave (the caller saves).
function CaptionField({
  label,
  value,
  draftOf,
  onSave,
}: {
  label: string
  value: string
  draftOf: (text: string) => Draft
  onSave: (text: string) => void
}) {
  const { text, change, flush } = useAutoSave(value, onSave)
  return (
    <Caption
      aria-label={label}
      placeholder="Légende"
      value={text}
      onChange={(e) => {
        change(e.target.value)
        keepDraft(draftOf(e.target.value))
      }}
      onBlur={flush}
    />
  )
}

const MenuColumn = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: ${({ theme }) => theme.spacing.sm};
`

const MenuItem = styled.button`
  align-self: stretch;
  padding: ${({ theme }) => `${theme.spacing.xs} ${theme.spacing.sm}`};
  border: none;
  border-radius: ${({ theme }) => theme.radii.sm};
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;

  &:hover {
    background: ${({ theme }) => theme.surface.hover};
  }

  &:disabled {
    opacity: ${({ theme }) => theme.opacity.disabled};
    cursor: not-allowed;
  }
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
  flex-wrap: wrap;
  justify-content: flex-end;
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

// Button of a block of text: it only shows while the pointer or the
// keyboard is on this block.
const BlockButtons = styled.span`
  position: absolute;
  z-index: 1;
  top: 0;
  right: 0;
  display: flex;
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.surface.windowSolid};
  opacity: 0;

  [data-piece]:hover > &,
  [data-piece]:focus-visible > &,
  &:has(:focus-visible) {
    opacity: 1;
  }
`

const AddText = styled(IconButton)`
  font-size: ${({ theme }) => theme.fontSizes.small};
  white-space: nowrap;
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
