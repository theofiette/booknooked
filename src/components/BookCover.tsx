import styled from 'styled-components'
import type { AppTheme } from '../theme/theme'

type CoverSize = 'thumb' | 'preview' | 'modal' | 'fill'

/**
 * Gives the width of a cover size.
 * In: the theme and the size. Out: a CSS width; 'fill' takes the whole
 * width of its container (book grid). Effects: none.
 */
function coverWidth(theme: AppTheme, size: CoverSize): string {
  switch (size) {
    case 'thumb':
      return theme.layout.coverThumbWidth
    case 'preview':
      return theme.layout.coverPreviewWidth
    case 'modal':
      return theme.layout.coverModalWidth
    case 'fill':
      return '100%'
  }
}

// BookCover
// Inputs: url, the cover address (may be missing); title, used as the
// image's alternative text; size, 'thumb' (search results), 'preview'
// (form), 'modal' (book preview) or 'fill' (book grid, full width).
// Output: the cover image, always with the same proportions (cropped if
// needed), or a blank fake cover of the same size when there is no
// address. Covers are Google Books links: they do not show offline.
// Effects: network (the browser loads the image).
export function BookCover({ url, title, size }: { url?: string; title: string; size: CoverSize }) {
  if (!url) {
    return <Placeholder $size={size} aria-label={`Pas de couverture pour ${title}`} />
  }
  return <Image $size={size} src={url} alt={`Couverture de ${title}`} loading="lazy" />
}

// Every cover has the same proportions: the image fills the frame and is
// cropped if its own proportions differ.
const Image = styled.img<{ $size: CoverSize }>`
  display: block;
  flex-shrink: 0;
  width: ${({ theme, $size }) => coverWidth(theme, $size)};
  aspect-ratio: ${({ theme }) => theme.layout.coverAspectRatio};
  object-fit: cover;
  border-radius: ${({ theme }) => theme.radii.sm};
`

const Placeholder = styled.div<{ $size: CoverSize }>`
  flex-shrink: 0;
  width: ${({ theme, $size }) => coverWidth(theme, $size)};
  aspect-ratio: ${({ theme }) => theme.layout.coverAspectRatio};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.colors.placeholderCover};
`
