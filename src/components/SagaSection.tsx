import { useState } from 'react'
import styled, { css } from 'styled-components'
import { stableIndex, stablePick } from '../domain/variety'
import { formatVolume, readCount, type SagaRow } from '../domain/sagas'
import { STATUS_LABELS } from '../domain/status'
import type { NameProblem } from '../domain/tagColors'
import type { Book, Saga } from '../domain/types'
import { serifTitle } from '../theme/mixins'
import { bookmark } from '../theme/whimsical/look'
import { BookCover, CoverFrame } from './BookCover'
import { TextButton } from './Button'
import { ConfirmDialog } from './ConfirmDialog'
import { SagaForm } from './SagaForm'

// SagaSection
// Inputs: row, a saga and its volumes in order; check, which tells whether a
// new name can be used; onSave, called with the new name and number of
// volumes, which gives back a promise of true once they are saved; onDelete,
// called once the user confirmed; onOpen,
// called with the book clicked; onAdd, called with the number of the missing
// volume clicked.
// Output: a bookmark of torn paper, a little tilted. On the left, the name of the saga, how many volumes are read and
// « Modifier », which puts a form in their place; on the right, the covers,
// with the number and the status under each. A book to read or to buy is
// faded, as on the timeline; a missing volume is a dashed frame.
// Effects: none besides calling the handlers (the page saves).
export function SagaSection({
  row,
  check,
  onSave,
  onDelete,
  onOpen,
  onAdd,
}: {
  row: SagaRow
  check: (name: string) => NameProblem
  onSave: (values: Pick<Saga, 'name' | 'total'>) => Promise<boolean>
  onDelete: () => void
  onOpen: (book: Book) => void
  onAdd: (volume: number) => void
}) {
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const { saga, volumes } = row

  // save
  // In: valid values. Out: nothing. Effects: calls onSave, then closes the
  // form if they were saved.
  async function save(values: Pick<Saga, 'name' | 'total'>) {
    if (await onSave(values)) {
      setEditing(false)
    }
  }

  return (
    <Section aria-label={saga.name} $tilt={stablePick(saga.id, bookmark.tilts)}>
      <Paper aria-hidden="true" $tear={stableIndex(saga.id, bookmark.tears.length)} />
      <Head $centered={!editing}>
        {editing ? (
          <SagaForm
            saga={saga}
            volumes={volumes.flatMap((v) => (v.book ? [v.volume] : []))}
            check={check}
            onSave={(values) => void save(values)}
            onCancel={() => setEditing(false)}
            onDelete={() => setDeleting(true)}
          />
        ) : (
          <>
            <Name>{saga.name}</Name>
            <Muted>{readCount(row)}</Muted>
            <TextButton type="button" aria-label={`Modifier la saga ${saga.name}`} onClick={() => setEditing(true)}>
              Modifier
            </TextButton>
          </>
        )}
      </Head>
      <Volumes>
        {volumes.map(({ volume, book }) => {
          const number = volume === undefined ? undefined : `Tome ${formatVolume(volume)}`
          if (!book) {
            return (
              <li key={`missing-${volume}`}>
                <Volume type="button" aria-label={`${number}, manquant : ajouter un livre`} onClick={() => onAdd(volume)}>
                  <Missing aria-hidden="true">+</Missing>
                  <Number>{number}</Number>
                  <Muted>Manquant</Muted>
                </Volume>
              </li>
            )
          }
          const status = STATUS_LABELS[book.status]
          return (
            <li key={book.id}>
              <Volume
                type="button"
                title={book.title}
                aria-label={[book.title, number, status].filter(Boolean).join(', ')}
                $planned={book.status === 'a_lire' || book.status === 'voulu'}
                onClick={() => onOpen(book)}
              >
                <BookCover url={book.coverUrl} title={book.title} size="plan" />
                <Number>{number}</Number>
                <Muted>{status}</Muted>
              </Volume>
            </li>
          )
        })}
      </Volumes>
      {deleting && (
        <ConfirmDialog
          message={`Supprimer la saga « ${saga.name} » ? Ses livres restent dans Mes livres.`}
          choices={[{ label: 'Supprimer', onChoose: onDelete }]}
          onCancel={() => setDeleting(false)}
        />
      )}
    </Section>
  )
}

const Section = styled.section<{ $tilt: string }>`
  position: relative;
  isolation: isolate; /* the paper stays behind the content, above the page */
  display: grid;
  grid-template-columns: ${({ theme }) => theme.layout.sagaNameWidth} minmax(0, 1fr);
  gap: ${({ theme }) => theme.spacing.md};
  padding: ${bookmark.padding};
  transform: ${({ $tilt }) => $tilt};

  /* The name goes above the covers. */
  @media ${({ theme }) => theme.narrow.window} {
    grid-template-columns: minmax(0, 1fr);
  }
`

// Apart from the content, so that the shadow follows the tears only.
const Paper = styled.span<{ $tear: number }>`
  position: absolute;
  inset: 0;
  z-index: -1;
  filter: ${bookmark.shadow};

  &::before,
  &::after {
    content: '';
    position: absolute;
  }

  &::before {
    inset: ${bookmark.coreSpread};
    background: ${bookmark.core};
    clip-path: ${({ $tear }) => bookmark.tears[$tear]?.core};
  }

  &::after {
    inset: ${bookmark.inset};
    background: ${bookmark.paper};
    clip-path: ${({ $tear }) => bookmark.tears[$tear]?.paper};
  }
`

const Head = styled.div<{ $centered: boolean }>`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: ${({ theme }) => theme.spacing.xs};

  @media not all and ${({ theme }) => theme.narrow.window} {
    align-self: start;
    justify-content: center;
    min-height: ${({ theme, $centered }) => ($centered ? theme.layout.sagaHeadHeight : 0)};
  }
`

const Name = styled.h2`
  ${serifTitle}
  max-width: 100%;
  margin: 0;
  font-size: ${({ theme }) => theme.fontSizes.sectionTitle};
  overflow-wrap: anywhere;
`

const Muted = styled.span`
  white-space: nowrap;
  color: ${({ theme }) => theme.text.muted};
`

const Volumes = styled.ul`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.layout.sagaVolumeGap};
  margin: 0;
  padding: 0;
  list-style: none;
`

const Volume = styled.button<{ $planned?: boolean }>`
  display: flex;
  flex-direction: column;
  width: ${({ theme }) => theme.layout.sagaVolumeWidth};
  padding: 0;
  border: none;
  border-radius: ${({ theme }) => theme.radii.cover};
  background: none;
  color: inherit;
  font: inherit;
  font-size: ${({ theme }) => theme.fontSizes.label};
  text-align: left;
  cursor: pointer;

  ${({ theme, $planned }) =>
    $planned &&
    css`
      & ${CoverFrame} {
        opacity: ${theme.opacity.planned};
      }
    `}
`

// As tall when the book has no number, so that every status lines up.
const Number = styled.span`
  min-height: ${({ theme }) => theme.lineHeights.body}em;
  margin-top: ${({ theme }) => theme.spacing.sm};
  white-space: nowrap;
  font-weight: ${({ theme }) => theme.fontWeights.bold};
`

const Missing = styled.span`
  display: flex;
  align-items: center;
  justify-content: center;
  width: ${({ theme }) => theme.layout.planCoverWidth};
  aspect-ratio: ${({ theme }) => theme.layout.coverAspectRatio};
  border: ${({ theme }) => theme.layout.dropZoneBorderWidth} dashed ${({ theme }) => theme.line.soft};
  border-radius: ${({ theme }) => theme.radii.cover};
  color: ${({ theme }) => theme.text.muted};
  font-family: ${({ theme }) => theme.fonts.title};
  font-size: ${({ theme }) => theme.fontSizes.missingVolume};

  ${Volume}:hover > & {
    background: ${({ theme }) => theme.surface.hover};
  }
`
