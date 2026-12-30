import styled from 'styled-components'
import { stableIndex } from '../domain/variety'
import { bookmark } from '../theme/whimsical/look'

// TornPaper
// Inputs: name, a text that chooses the tear, always the same one; small, true
// for the bookmark of a book's page.
// Output: a sheet of cream paper torn by hand, that fills its parent, behind
// the content. The parent needs « position: relative » and « isolation:
// isolate ». Apart from the content, so that the shadow follows the tears only.
// Effects: none.
export function TornPaper({ name, small = false }: { name: string; small?: boolean }) {
  const tears = small ? bookmark.smallTears : bookmark.tears
  const { core, paper } = tears[stableIndex(name, tears.length)] ?? tears[0]
  return <Sheet aria-hidden="true" $core={core} $paper={paper} />
}

const Sheet = styled.span<{ $core: string; $paper: string }>`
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
    clip-path: ${({ $core }) => $core};
  }

  &::after {
    inset: ${bookmark.inset};
    background: ${bookmark.paper};
    clip-path: ${({ $paper }) => $paper};
  }
`
