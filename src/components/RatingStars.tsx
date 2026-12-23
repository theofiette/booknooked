import styled from 'styled-components'
import { formatRating } from '../domain/bookList'
import { STAR_COUNT, starFill } from '../domain/rating'
import { Icon } from './Icon'

// RatingStars
// Inputs: rating, from 0.5 to 5.
// Output: five small stars, for reading only (StarRating is the one that
// changes a rating).
// Effects: none.
export function RatingStars({ rating }: { rating: number }) {
  return (
    <Stars role="img" aria-label={`Note : ${formatRating(rating)} / 5`}>
      {Array.from({ length: STAR_COUNT }, (_, index) => {
        const fill = starFill(rating, index)
        return (
          <Star key={index}>
            <Icon name="star" />
            {fill !== 'empty' && (
              <Filled $half={fill === 'half'}>
                <Icon name="star" filled />
              </Filled>
            )}
          </Star>
        )
      })}
    </Stars>
  )
}

const Stars = styled.span`
  display: inline-flex;
  font-size: ${({ theme }) => theme.fontSizes.body};
  line-height: 1;
`

const Star = styled.span`
  position: relative;
  color: ${({ theme }) => theme.rating.empty};
`

// The filled star, drawn over the empty one and cut in half for a half star.
const Filled = styled.span<{ $half: boolean }>`
  position: absolute;
  inset: 0;
  overflow: hidden;
  width: ${({ $half }) => ($half ? '50%' : '100%')};
  color: ${({ theme }) => theme.rating.full};
`
