import styled, { css, useTheme } from 'styled-components'
import { serifTitle } from '../theme/mixins'
import { titleWord } from '../theme/whimsical/look'
import { IlluminatedInitial } from './IlluminatedInitial'

// PageTitle
// Inputs: children, the title text; initials, the words that get an
// illuminated initial in the whimsical look: the first one unless
// 'every-word'; className, given by styled().
// Output: the main heading (h1) of a page.
// Effects: none.
export function PageTitle({
  children,
  initials = 'first-word',
  className,
}: {
  children: string
  initials?: 'first-word' | 'every-word'
  className?: string
}) {
  const { whimsical } = useTheme()
  if (!whimsical) {
    return <Heading className={className}>{children}</Heading>
  }
  // Screen readers get the plain text, not a word without its first letter.
  return (
    <Heading className={className} aria-label={children}>
      <span aria-hidden="true">
        {children.split(' ').map((word, index) => (
          // The words of a title never move: their rank is a good key.
          <span key={index}>
            {index > 0 && ' '}
            {index === 0 || initials === 'every-word' ? (
              <Word>
                <IlluminatedInitial letter={word.charAt(0).toUpperCase()} />
                {word.slice(1)}
              </Word>
            ) : (
              word
            )}
          </span>
        ))}
      </span>
    </Heading>
  )
}

const Heading = styled.h1`
  ${serifTitle}
  margin: 0 0 ${({ theme }) => theme.spacing.lg};
  font-size: ${({ theme }) => theme.fontSizes.title};
`

const Word = styled.span`
  ${css`
    white-space: nowrap;

    & > svg {
      width: ${titleWord.initialSize};
      height: ${titleWord.initialSize};
      margin-right: ${titleWord.gap};
      vertical-align: ${titleWord.drop};
      filter: ${titleWord.shadow};
    }
  `}
`
