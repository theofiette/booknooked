import styled, { useTheme } from 'styled-components'
import { formatRating } from '../domain/bookList'
import { ratingForStar, STAR_COUNT, starFill, type StarHalf } from '../domain/rating'
import { TextButton } from './Button'

// StarRating
// Inputs: rating, the current rating (0.5 to 5, undefined = not rated);
// onChange, called with the new rating, or undefined when the user
// removes it.
// Output: five stars; the left half of a star gives a half star, the
// right half a whole star (one button per half, so it also works with the
// keyboard). The rating is written next to the stars, with a « Retirer la
// note » link when there is one.
// Effects: none besides calling onChange.
export function StarRating({
  rating,
  onChange,
}: {
  rating: number | undefined
  onChange: (rating: number | undefined) => void
}) {
  const theme = useTheme()
  const halves: StarHalf[] = ['left', 'right']
  return (
    <Row>
      <Stars role="group" aria-label="Note">
        {Array.from({ length: STAR_COUNT }, (_, index) => {
          const fill = starFill(rating, index)
          return (
            <Star key={index}>
              <span aria-hidden="true">{theme.icons.starEmpty}</span>
              {fill !== 'empty' && (
                <Filled aria-hidden="true" $half={fill === 'half'}>
                  {theme.icons.starFull}
                </Filled>
              )}
              {halves.map((half) => {
                const value = ratingForStar(index, half)
                return (
                  <HalfButton
                    key={half}
                    type="button"
                    $half={half}
                    aria-label={`${formatRating(value)} sur 5`}
                    aria-pressed={rating === value}
                    title={`${formatRating(value)} / 5`}
                    onClick={() => onChange(value)}
                  />
                )
              })}
            </Star>
          )
        })}
      </Stars>
      <Muted>{rating === undefined ? 'Pas encore noté' : `${formatRating(rating)} / 5`}</Muted>
      {rating !== undefined && (
        <TextButton type="button" onClick={() => onChange(undefined)}>
          Retirer la note
        </TextButton>
      )}
    </Row>
  )
}

const Row = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => theme.spacing.sm};
`

const Stars = styled.div`
  display: inline-flex;
`

// One star: the empty glyph, the filled glyph drawn over it (cut in half
// for a half star), and two invisible buttons covering each half.
const Star = styled.span`
  position: relative;
  display: inline-block;
  color: ${({ theme }) => theme.colors.starEmpty};
  font-size: ${({ theme }) => theme.fontSizes.star};
  line-height: 1;
`

const Filled = styled.span<{ $half: boolean }>`
  position: absolute;
  inset: 0;
  overflow: hidden;
  width: ${({ $half }) => ($half ? '50%' : '100%')};
  color: ${({ theme }) => theme.colors.star};
`

const HalfButton = styled.button<{ $half: StarHalf }>`
  position: absolute;
  top: 0;
  bottom: 0;
  left: ${({ $half }) => ($half === 'left' ? '0' : '50%')};
  width: 50%;
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
`

const Muted = styled.span`
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: ${({ theme }) => theme.fontSizes.small};
`
