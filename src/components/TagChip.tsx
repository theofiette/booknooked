import styled, { css } from 'styled-components'
import type { TagAppearance } from '../domain/tagAppearance'
import type { TagShape } from '../domain/types'
import { stablePick } from '../domain/variety'
import type { AppTheme } from '../theme/theme'
import { tags as handmade } from '../theme/whimsical/look'
import { Icon } from './Icon'

/**
 * Finds the color of a palette key.
 * In: the theme and a key stored in the database (e.g. 'pink').
 * Out: the color; a neutral tint if the key is unknown. Effects: none.
 */
function paletteColor(theme: AppTheme, key: string): string {
  return Object.hasOwn(theme.tagPalette, key)
    ? theme.tagPalette[key as keyof AppTheme['tagPalette']]
    : theme.surface.hover
}

/**
 * Finds the color of the paper of a tag.
 * In: the theme, a palette key and whether the tag is paler because it is
 * not chosen. Out: a CSS color. Effects: none.
 */
function paperColor(theme: AppTheme, key: string, pale = false): string {
  const color = paletteColor(theme, key)
  return pale ? `color-mix(in srgb, ${color} ${theme.opacity.tagOff}, ${theme.surface.windowSolid})` : color
}

// TagChip
// Inputs: name, the tag's name; appearance, its color key and shape;
// selected (optional), for chips used as toggles; onClick (optional): when
// given, the chip is a toggle button, else plain text.
// Output: a small piece of colored paper with the name, slightly tilted
// (always the same way for a given name). A toggle that is not chosen is
// paler; a chosen one has its full color and a check mark.
// Effects: none besides calling onClick.
export function TagChip({
  name,
  appearance,
  selected,
  onClick,
}: {
  name: string
  appearance: TagAppearance
  selected?: boolean
  onClick?: () => void
}) {
  const pale = onClick !== undefined && !selected
  const paper = (
    <TagPaper $color={appearance.color} $shape={appearance.shape} $pale={pale}>
      {selected && <Icon name="check" />}
      {name}
    </TagPaper>
  )
  if (onClick) {
    return (
      <ToggleTilt type="button" $name={name} aria-pressed={selected ?? false} onClick={onClick}>
        {paper}
      </ToggleTilt>
    )
  }
  return <Tilt $name={name}>{paper}</Tilt>
}

const tilt = css<{ $name: string }>`
  display: inline-block;
  max-width: 100%;
  transform: ${({ theme, $name }) => stablePick($name, theme.transforms.tags)};
`

const Tilt = styled.span<{ $name: string }>`
  ${tilt}
`

// The button itself is not cut to the shape of the paper, so that its
// focus outline stays visible.
const ToggleTilt = styled.button<{ $name: string }>`
  ${tilt}
  padding: 0;
  border: none;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
`

/** Cut of each paper shape. */
const shapeStyles: Readonly<Record<TagShape, ReturnType<typeof css>>> = {
  circle: css`
    border-radius: ${({ theme }) => theme.radii.pill};
  `,
  square: css`
    -webkit-mask: ${({ theme }) => theme.edges.tagTicket};
    mask: ${({ theme }) => theme.edges.tagTicket};
  `,
  star: css`
    clip-path: ${({ theme }) => theme.edges.tagTorn};
  `,
  triangle: css`
    padding: ${({ theme }) => theme.layout.tagLabelPadding};
    clip-path: ${({ theme }) => theme.edges.tagLabel};

    &::after {
      content: '';
      position: absolute;
      top: 50%;
      left: ${({ theme }) => theme.layout.tagEyeletLeft};
      width: ${({ theme }) => theme.layout.tagEyelet};
      height: ${({ theme }) => theme.layout.tagEyelet};
      border-radius: ${({ theme }) => theme.radii.pill};
      background: ${({ theme }) => theme.surface.windowSolid};
      transform: translateY(-50%);
    }
  `,
}

/** What the whimsical look adds to each shape: a stitched label with its
 * string, a stitched pill, or a torn paper with a white edge.
 * In: the color of the tag. Out: its styles. Effects: none. */
const handmadeStyles: Readonly<Record<TagShape, (color: string) => ReturnType<typeof css>>> = {
  square: () => css`
    -webkit-mask: none;
    mask: none;
    margin-left: ${handmade.stringRoom};
    padding: ${handmade.labelPadding};
    border-radius: ${handmade.labelRadius};
    outline: ${handmade.seam};
    outline-offset: ${handmade.seamInset};

    &::after {
      content: '';
      position: absolute;
      top: ${handmade.stringPlace.top};
      left: ${handmade.stringPlace.left};
      width: ${handmade.stringPlace.width};
      height: ${handmade.stringPlace.height};
      background: ${handmade.string} center / contain no-repeat;
    }
  `,
  circle: () => css`
    outline: ${handmade.seam};
    outline-offset: ${handmade.seamInset};
  `,
  triangle: () => css`
    outline: ${handmade.seam};
    outline-offset: ${handmade.seamInset};
  `,
  star: (color) => css`
    isolation: isolate;
    padding: ${handmade.tornPadding};
    background: ${handmade.tornEdge};

    &::before {
      content: '';
      position: absolute;
      inset: ${handmade.tornInset};
      z-index: -1;
      background: ${color};
      clip-path: ${({ theme }) => theme.edges.tagTorn};
    }
  `,
}

// TagPaper
// Inputs: $color, a palette key; $shape, the tag shape; $pale, true for a
// tag that is not chosen; children, the text (may be empty, for a sample).
// Output: the piece of paper alone, without its tilt.
// Effects: none.
export const TagPaper = styled.span<{ $color: string; $shape: TagShape; $pale?: boolean }>`
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.xs};
  max-width: 100%;
  padding: ${({ theme }) => theme.layout.tagPadding};
  background: ${({ theme, $color, $pale }) => paperColor(theme, $color, $pale)};
  color: ${({ theme }) => theme.text.main};
  font-size: ${({ theme }) => theme.fontSizes.small};
  overflow-wrap: anywhere;
  transition: background ${({ theme }) => theme.motion.fade};
  ${({ $shape }) => shapeStyles[$shape]}
  ${({ theme, $color, $shape, $pale }) =>
    theme.whimsical && handmadeStyles[$shape](paperColor(theme, $color, $pale))}
`
