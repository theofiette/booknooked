import { useEffect, useRef, useState } from 'react'
import styled, { useTheme } from 'styled-components'
import type { Book, Tag, TagCategory } from '../domain/types'
import { Notebook } from './Notebook'
import { ReadingSheetEditor } from './ReadingSheetEditor'

// SheetPeek
// Inputs: book, whose sheet is shown; tags and categories, for its tags;
// pageWidth, the width of the sheet on the book's page, in pixels.
// Output: the real page of the reading sheet (same component as on the
// book's page, laid out at the same width), then shrunk to the width of its
// frame, like a photo of it. Goes in a PeekFrame, which makes it inert: it
// is only looked at.
// Effects: database (reads the pictures of the sheet).
export function SheetPeek({
  book,
  tags,
  categories,
  pageWidth,
}: {
  book: Book
  tags: readonly Tag[]
  categories: readonly TagCategory[]
  pageWidth: number
}) {
  const theme = useTheme()
  const holder = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0)

  useEffect(() => {
    setScale((holder.current?.clientWidth ?? 0) / pageWidth)
  }, [pageWidth])

  return (
    <div ref={holder}>
      {scale > 0 && (
        <Shrunk style={{ width: pageWidth, minHeight: theme.layout.peekHeight / scale, transform: `scale(${scale})` }}>
          <Notebook read={book.status === 'lu'} justRead={false}>
            <ReadingSheetEditor book={book} tags={tags} categories={categories} onError={ignore} miniature />
          </Notebook>
        </Shrunk>
      )}
    </div>
  )
}

/**
 * Receives the error messages of the sheet, which cannot be edited here.
 * In: nothing. Out: nothing. Effects: none.
 */
function ignore(): void {}

// PeekFrame
// Inputs: children, the miniature. Output: its place behind the cover,
// hidden until the card slides it out (see BookGrid). Lets the pointer
// through. No background: what is behind shows through the holes of the
// binding. Effects: none.
export const PeekFrame = styled.div`
  position: absolute;
  z-index: -1;
  top: 0;
  right: ${({ theme }) => theme.layout.peekInset}px;
  left: ${({ theme }) => theme.layout.peekInset}px;
  height: ${({ theme }) => theme.layout.peekHeight}px;
  overflow: hidden;
  border-radius: ${({ theme }) => theme.radii.spine};
  box-shadow: ${({ theme }) => theme.shadows.peek};
  visibility: hidden;
  pointer-events: none;
`

const Shrunk = styled.div`
  display: flex;
  transform-origin: top left;
`
