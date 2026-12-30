import { useId, useState } from 'react'
import styled from 'styled-components'
import { formatVolume, type SagaProposal } from '../domain/sagas'
import { serifTitle } from '../theme/mixins'
import { BookCover } from './BookCover'
import { Button, OutlineButton, TextButton } from './Button'

/** Proposals shown before a click on « Voir les autres ». */
const SHOWN = 2

// SagaProposals
// Inputs: proposals, the books whose title gives a saga (at least one);
// onConfirm and onRefuse, called with the proposal the user answers.
// Output: « Sagas à confirmer » and its count, then one line per book: cover,
// title, saga guessed, « Confirmer » and « Refuser ». Only the first two
// show until a click on « Voir les N autres ». In a narrow window, the two
// buttons go under the texts.
// Effects: none besides calling the handlers (the page saves).
export function SagaProposals({
  proposals,
  onConfirm,
  onRefuse,
}: {
  proposals: readonly SagaProposal[]
  onConfirm: (proposal: SagaProposal) => void
  onRefuse: (proposal: SagaProposal) => void
}) {
  const titleId = useId()
  const [all, setAll] = useState(false)
  const shown = all ? proposals : proposals.slice(0, SHOWN)
  const others = proposals.length - shown.length
  return (
    <Box aria-labelledby={titleId}>
      <Heading id={titleId}>
        Sagas à confirmer <Count>{proposals.length}</Count>
      </Heading>
      <List>
        {shown.map((proposal) => {
          const { book, guess } = proposal
          return (
            <Line key={book.id}>
              <BookCover url={book.coverUrl} title={book.title} size="band" />
              <Texts>
                <Title>{book.title}</Title>
                <Guess>{`Saga : ${guess.name}, tome ${formatVolume(guess.volume)}`}</Guess>
              </Texts>
              <Answers>
                <Button type="button" aria-label={`Confirmer la saga de ${book.title}`} onClick={() => onConfirm(proposal)}>
                  Confirmer
                </Button>
                <OutlineButton type="button" aria-label={`Refuser la saga de ${book.title}`} onClick={() => onRefuse(proposal)}>
                  Refuser
                </OutlineButton>
              </Answers>
            </Line>
          )
        })}
      </List>
      {others > 0 && (
        <TextButton type="button" onClick={() => setAll(true)}>
          {others === 1 ? 'Voir l’autre' : `Voir les ${others} autres`}
        </TextButton>
      )}
    </Box>
  )
}

const Box = styled.section`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: ${({ theme }) => theme.spacing.sm};
  padding: ${({ theme }) => theme.spacing.md};
  border: 1px solid ${({ theme }) => theme.line.soft};
  border-radius: ${({ theme }) => theme.radii.control};
  background: ${({ theme }) => theme.surface.control};
`

const Heading = styled.h2`
  ${serifTitle}
  margin: 0;
  font-size: ${({ theme }) => theme.fontSizes.sectionTitle};
`

const Count = styled.span`
  color: ${({ theme }) => theme.text.muted};
  font-size: ${({ theme }) => theme.fontSizes.cover};
`

const List = styled.ul`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.sm};
  width: 100%;
  margin: 0;
  padding: 0;
  list-style: none;
`

const Line = styled.li`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.sm};

  @media ${({ theme }) => theme.narrow.window} {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);

    & > :first-child {
      grid-row: span 2;
    }
  }
`

const Answers = styled.span`
  display: flex;
  gap: ${({ theme }) => theme.spacing.sm};
`

const Texts = styled.span`
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  overflow-wrap: anywhere;
`

const Title = styled.span`
  font-weight: ${({ theme }) => theme.fontWeights.bold};
`

const Guess = styled.span`
  color: ${({ theme }) => theme.text.muted};
`
