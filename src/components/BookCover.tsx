import styled from 'styled-components'

type CoverSize = 'thumb' | 'preview'

// BookCover
// Inputs: url, the cover address (may be missing); title, used as the
// image's alternative text; size, 'thumb' (search results) or 'preview'
// (form).
// Output: the cover image, or an empty frame of the same size when there
// is no address. Covers are Google Books links: they do not show offline.
// Effects: network (the browser loads the image).
export function BookCover({ url, title, size }: { url?: string; title: string; size: CoverSize }) {
  if (!url) {
    return <Placeholder $size={size} aria-label={`Pas de couverture pour ${title}`} />
  }
  return <Image $size={size} src={url} alt={`Couverture de ${title}`} loading="lazy" />
}

const Image = styled.img<{ $size: CoverSize }>`
  display: block;
  flex-shrink: 0;
  width: ${({ theme, $size }) =>
    $size === 'thumb' ? theme.layout.coverThumbWidth : theme.layout.coverPreviewWidth};
  height: auto;
  border-radius: ${({ theme }) => theme.radii.sm};
`

const Placeholder = styled.div<{ $size: CoverSize }>`
  flex-shrink: 0;
  width: ${({ theme, $size }) =>
    $size === 'thumb' ? theme.layout.coverThumbWidth : theme.layout.coverPreviewWidth};
  aspect-ratio: ${({ theme }) => theme.layout.coverAspectRatio};
  border: 1px dashed ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.colors.surface};
`
