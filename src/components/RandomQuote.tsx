import { useState } from 'react'
import styled from 'styled-components'
import { pickQuote, savedQuotes } from '../domain/savedQuotes'
import type { Book } from '../domain/types'
import { gingham, quoteScrap, sticker } from '../theme/whimsical/look'

// RandomQuote
// Inputs: books, the whole library.
// Output: a scrap of an old page with one of the saved quotes, picked at
// random each time the page opens, and the title of its book; nothing when
// no quote is saved. A long quote is cut.
// Effects: none.
export function RandomQuote({ books }: { books: readonly Book[] }) {
  // Drawn once: the quote does not change while the page is open.
  const [draw] = useState(() => Math.random())
  const quote = pickQuote(savedQuotes(books), draw)
  if (!quote) {
    return null
  }
  return (
    <Scrap>
      <Paper>
        <Source>{quote.bookTitle}</Source>
        <Text>{quote.text}</Text>
      </Paper>
      <Tape aria-hidden="true" />
      <Butterfly src={quoteScrap.butterfly.image} alt="" />
    </Scrap>
  )
}

const Scrap = styled.figure`
  position: relative;
  flex: 0 1 ${quoteScrap.width};
  min-width: 0;
  margin: ${quoteScrap.margin};
  filter: ${quoteScrap.shadow};
  transform: ${quoteScrap.tilt};

  @media ${quoteScrap.wide} {
    margin: ${quoteScrap.wideMargin};
  }
`

const Paper = styled.div`
  padding: ${quoteScrap.padding};
  background: ${quoteScrap.paper};
  clip-path: ${quoteScrap.edges};
  color: ${quoteScrap.ink};

  @media ${({ theme }) => theme.narrow.window} {
    padding: ${quoteScrap.narrowPadding};
  }
`

const Source = styled.figcaption`
  overflow: hidden;
  font-family: ${quoteScrap.sourceFont};
  font-size: ${quoteScrap.sourceSize};
  letter-spacing: ${quoteScrap.sourceSpacing};
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
`

const Text = styled.blockquote`
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  font-family: ${({ theme }) => theme.fonts.title};
  font-size: ${quoteScrap.textSize};
  line-height: ${quoteScrap.lineHeight};
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: ${quoteScrap.lines};
`

const Tape = styled.div`
  position: absolute;
  top: ${quoteScrap.tape.top};
  left: ${quoteScrap.tape.left};
  width: ${quoteScrap.tape.width};
  height: ${quoteScrap.tape.height};
  background: ${gingham.background};
  clip-path: ${gingham.edges};
  transform: ${quoteScrap.tape.tilt};
`

const Butterfly = styled.img`
  position: absolute;
  right: ${quoteScrap.butterfly.right};
  bottom: ${quoteScrap.butterfly.bottom};
  width: ${quoteScrap.butterfly.width};
  filter: ${sticker.shadow};
  transform: ${quoteScrap.butterfly.tilt};
`
