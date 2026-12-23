// The whimsical look: the usual theme with other fonts, warmer papers and
// room for the engraved border. What only exists in this look (border,
// initials, stickers) is in look.ts.

import { theme, type AppTheme } from '../theme.ts'

const oldPrint = "'IM Fell English', Georgia, serif"

/** Uneven ends of a torn piece of tape. */
const tornTape =
  'polygon(0 0, 4% 3%, 100% 0, 98% 12%, 100% 25%, 97.5% 40%, 100% 55%, 98% 70%, 100% 86%, 98.5% 100%, 2% 100%, 0 88%, 2% 72%, 0 58%, 2.5% 42%, 0 28%, 2% 14%)'

export const whimsicalTheme: AppTheme = {
  ...theme,
  whimsical: true,
  paper: {
    ...theme.paper,
    page: 'radial-gradient(rgba(90, 120, 140, 0.16) 1px, transparent 1.2px) 0 0 / 18px 18px, #f5ecd6',
    tapes: ['#d9c48f', '#b9c6ad'],
  },
  edges: { ...theme.edges, tape: tornTape },
  fonts: { ...theme.fonts, title: oldPrint, tab: oldPrint },
  fontSizes: {
    ...theme.fontSizes,
    sectionTitle: '25px',
    bookTitle: '30px',
    title: '60px',
    brand: '30px',
    tab: '19px',
    month: '21px',
  },
  layout: {
    ...theme.layout,
    framedPadding: '20px 28px 28px',
    // Inside the border of the notebook.
    pagePadding: '54px 54px 48px',
    stampTop: '52px',
    stampRight: '52px',
    tapeWidth: '92px',
    tapeHeight: '26px',
    tapeTop: '-14px',
  },
}
