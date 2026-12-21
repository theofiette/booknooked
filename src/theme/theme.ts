// Design tokens for BookNooked.
// This is the ONLY place where visual values (colors, fonts, sizes, spacing,
// radii) may appear. V1 uses a deliberately neutral look; the real aesthetic
// will replace these values later without touching components.

export const theme = {
  colors: {
    background: '#ffffff',
    surface: '#f5f5f5',
    border: '#e0e0e0',
    text: '#1f1f1f',
    textMuted: '#6b6b6b',
    accent: '#3d3d3d',
    accentText: '#ffffff',
    error: '#b3261e',
    backdrop: 'rgba(0, 0, 0, 0.4)', // behind the book preview
    placeholderCover: '#ffffff', // fake cover of a book without one
    star: '#3d3d3d', // filled part of a rating star
    starEmpty: '#c4c4c4', // empty part of a rating star
    dropZone: '#fafafa', // timeline list while a book is dragged over it
  },
  shadows: {
    dragged: '0 4px 12px rgba(0, 0, 0, 0.15)', // book being dragged
  },
  fonts: {
    body: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  },
  fontSizes: {
    small: '0.875rem',
    body: '1rem',
    title: '1.5rem',
    sectionTitle: '1.125rem', // headings inside a page (Tags, Fiche de lecture…)
    star: '1.75rem', // rating stars
    brand: '1.25rem',
  },
  fontWeights: {
    regular: 400,
    bold: 600,
  },
  lineHeights: {
    body: 1.5,
  },
  spacing: {
    xs: '0.25rem',
    sm: '0.5rem',
    md: '1rem',
    lg: '1.5rem',
    xl: '2rem',
  },
  radii: {
    sm: '4px',
    md: '8px',
  },
  // Provisional pastel palette for tags. Data stores only the keys
  // (e.g. 'pink'), so the colors can change without touching saved books.
  tagPalette: {
    pink: '#f8c8d4',
    peach: '#fcd5b5',
    lemon: '#fdf1a8',
    mint: '#c4ecd4',
    sky: '#c3e0f5',
    lavender: '#d9cdf3',
    coral: '#f7b7a8',
    sage: '#d3e2c3',
    lilac: '#ebc8ec',
    aqua: '#bfe8e6',
    butter: '#f6e3b4',
    periwinkle: '#c9d2f2',
  },
  // Symbol drawn before a tag's name, for each tag shape.
  tagShapeGlyphs: {
    circle: '●',
    triangle: '▲',
    star: '★',
    square: '■',
  },
  // Symbols of the small icon buttons (their French names are given to
  // screen readers by the components).
  icons: {
    edit: '✎',
    remove: '×',
    moveUp: '↑',
    moveDown: '↓',
    starFull: '★',
    starEmpty: '☆',
    dragHandle: '⠿', // grip used to drag a book in the timeline
  },
  opacity: {
    disabled: 0.5,
    dragSource: 0.4, // place left by a book being dragged
  },
  layout: {
    sidebarWidth: '240px',
    contentMaxWidth: '720px', // search and add-a-book form
    coverThumbWidth: '48px', // cover in the search results
    coverPreviewWidth: '96px', // cover preview in the add-a-book form
    coverModalWidth: '160px', // cover in the book preview
    bookGridColumnMin: '140px', // narrowest column of the book grid
    modalMaxWidth: '640px', // book preview
    gridTitleLines: 2, // lines of a title in the book grid before it is cut
    coverAspectRatio: '2 / 3', // every cover, real or fake
    textAreaMinHeight: '8em',
    colorSwatchSize: '1.75rem', // color choices of a tag or category
    swatchBorderWidth: '2px', // outline of the chosen color or shape
    quoteBorderWidth: '3px', // line on the left of a quote
    dropZoneMinHeight: '5rem', // empty timeline list, still a drop target
    dropZoneBorderWidth: '2px', // dashed outline of a timeline list
    queueNumberWidth: '2ch', // place number of a book in the timeline
  },
} as const

export type AppTheme = typeof theme
