import styled from 'styled-components'
import { playGesture } from '../hooks/useSound'
import { PageTitle } from './PageTitle'
import { Row, Tab } from './StatusTabs'

// ViewTitle
// Inputs: children, the title of the page; initials, see PageTitle; views, the
// views of the page with their labels; current, the view shown; onChange,
// called with the view picked; className, given by styled().
// Output: the title of the page and, beside it, a tab for each view.
// Effects: sound; calls onChange.
export function ViewTitle<View extends string>({
  children,
  initials,
  views,
  current,
  onChange,
  className,
}: {
  children: string
  initials?: 'first-word' | 'every-word'
  views: readonly { view: View; label: string }[]
  current: View
  onChange: (view: View) => void
  className?: string
}) {
  return (
    <TitleRow className={className}>
      <PageTitle initials={initials}>{children}</PageTitle>
      <Row role="tablist" aria-label="Vue">
        {views.map(({ view, label }) => (
          <Tab
            key={view}
            type="button"
            role="tab"
            aria-selected={view === current}
            onClick={() => {
              if (view !== current) {
                playGesture('pick')
              }
              onChange(view)
            }}
          >
            {label}
          </Tab>
        ))}
      </Row>
    </TitleRow>
  )
}

const TitleRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => `${theme.spacing.sm} ${theme.spacing.xl}`};

  & > [role='tablist'] {
    align-self: center;
  }
`
