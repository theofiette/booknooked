import styled from 'styled-components'
import { stablePick } from '../domain/variety'
import type { AppTheme } from '../theme/theme'

type CoverSize = 'band' | 'plan' | 'row' | 'stamp' | 'thumb' | 'preview' | 'modal' | 'fill' | 'mini'

/**
 * Gives the width of a cover size.
 * In: the theme and the size. Out: a CSS width; 'fill' (book grid) and
 * 'mini' (month of a goal) take the whole width of their container. Effects: none.
 */
function coverWidth(theme: AppTheme, size: CoverSize): string {
  switch (size) {
    case 'band':
      return theme.layout.coverBandWidth
    case 'plan':
      return theme.layout.planCoverWidth
    case 'row':
      return theme.layout.coverRowWidth
    case 'stamp':
      return theme.layout.coverStampWidth
    case 'thumb':
      return theme.layout.coverThumbWidth
    case 'preview':
      return theme.layout.coverPreviewWidth
    case 'modal':
      return theme.layout.coverModalWidth
    case 'fill':
    case 'mini':
      return '100%'
  }
}

/** Tells whether a cover is too small to write on. In: its size. Out: true or
 * false. Effects: none. */
function isTiny(size: CoverSize): boolean {
  return size === 'thumb' || size === 'band' || size === 'row' || size === 'stamp' || size === 'mini'
}

// BookCover
// Inputs: url, the cover address (may be missing); title, used as the
// image's alternative text; size, 'band' (horizontal timeline), 'plan' (reading plan),
// 'row' (list of a goal), 'stamp' (yearly goal), 'thumb' (search results), 'preview'
// (form), 'modal' (book page) 'fill' (book grid, full width) or
// 'mini' (month of a goal, full width).
// Output: the cover seen as a book lying flat (shaded spine on the left,
// shadow), always with the same proportions (cropped if needed). Without
// an address: a washed color, always the same for a given title, with the
// title written on it (except on thumbnails, too small to be read).
// Covers are Google Books links: they do not show offline.
// Effects: network (the browser loads the image).
export function BookCover({ url, title, size }: { url?: string; title: string; size: CoverSize }) {
  if (!url) {
    return (
      <CoverFrame $size={size} role="img" aria-label={`Pas de couverture pour ${title}`}>
        <Fake $title={title} $size={size}>
          {!isTiny(size) && title}
        </Fake>
      </CoverFrame>
    )
  }
  return (
    <CoverFrame $size={size}>
      <Image src={url} alt={`Couverture de ${title}`} loading="lazy" />
    </CoverFrame>
  )
}

// CoverFrame
// Inputs: $size, the cover size. Output: the shape of the book: size,
// corners, shadow and spine. Exported so that a card can lift it on hover.
// Effects: none.
export const CoverFrame = styled.span<{ $size: CoverSize }>`
  position: relative;
  display: block;
  flex-shrink: 0;
  width: ${({ theme, $size }) => coverWidth(theme, $size)};
  aspect-ratio: ${({ theme }) => theme.layout.coverAspectRatio};
  border-radius: ${({ theme }) => theme.radii.cover};
  box-shadow: ${({ theme }) => theme.shadows.cover};

  &::after {
    content: '';
    position: absolute;
    inset: 0 auto 0 0;
    width: ${({ theme, $size }) =>
      isTiny($size) || $size === 'plan' ? theme.layout.coverThumbSpineWidth : theme.layout.coverSpineWidth};
    border-radius: ${({ theme }) => theme.radii.cover};
    background: ${({ theme }) => theme.coverSpine};
  }
`

// Every cover has the same proportions: the image fills the frame and is
// cropped if its own proportions differ.
const Image = styled.img`
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: inherit;
`

const Fake = styled.span<{ $title: string; $size: CoverSize }>`
  display: block;
  height: 100%;
  overflow: hidden;
  padding: ${({ theme, $size }) =>
    isTiny($size) ? 0 : $size === 'plan' ? theme.layout.planCoverTextPadding : theme.layout.coverTextPadding};
  border-radius: inherit;
  background: ${({ theme, $title }) => stablePick($title, theme.coverTints)};
  color: ${({ theme }) => theme.text.main};
  font-family: ${({ theme }) => theme.fonts.title};
  font-size: ${({ theme, $size }) =>
    $size === 'plan' ? theme.fontSizes.planCover : $size === 'preview' ? theme.fontSizes.small : theme.fontSizes.cover};
  line-height: ${({ theme }) => theme.lineHeights.title};
  overflow-wrap: anywhere;
`
