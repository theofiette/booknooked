// Design tokens for BookNooked.
// src/theme/ is the ONLY place where visual values (colors, fonts, sizes,
// spacing, radii, textures) may appear.
//
// Two levels:
// - the primitives below: raw values, named by family. Never used outside
//   this file;
// - the exported theme: roles (surface.windowSolid, text.muted, paper.grid…).
//   Components only know these names.

import { drawFasteners } from './fasteners.ts'

const tartan = {
  forest: '#2c3a2c',
  burgundy: '#7a2a2a',
  cream: '#e8dcbe',
  midnight: '#1f2a3c',
  rust: '#b5763a',
} as const

const ink = {
  main: '#2a2622',
  secondary: '#5b544b',
  marginRed: '#a8322e',
} as const

const pastel = {
  pink: '#f6c9d0',
  mint: '#cfe6d5',
  blue: '#cdd9f2',
  yellow: '#f5e3a8',
} as const

const washed = {
  burgundy: '#d9a7a0',
  sage: '#b9c6ad',
  slate: '#aebbc6',
  mustard: '#e3cf94',
} as const

const cream = {
  window: '#faf6ee',
  paper: '#f3ecda',
  grid: '#f7f3e8',
  page: '#f5ecd6',
  ruled: '#fbf8ef',
  rings: '#e7dcc4',
  kraft: '#c9a974',
} as const

/**
 * Builds a color with some transparency.
 * In: a '#rrggbb' color and its opacity, from 0 to 1. Out: a CSS color.
 * Effects: none.
 */
function fade(hex: string, opacity: number): string {
  const channel = (start: number) => Number.parseInt(hex.slice(start, start + 2), 16)
  return `rgba(${channel(1)}, ${channel(3)}, ${channel(5)}, ${opacity})`
}

/**
 * Draws the pointer that turns a piece.
 * In: the color of the arrow and of its outline. Out: a CSS cursor, with
 * the usual hand where the browser refuses the drawing. Effects: none.
 */
function turnCursor(color: string, outline: string): string {
  const arrow = 'M18.5 8.5A8 8 0 1 0 20 13M19.5 4v5h-5'
  const line = (stroke: string, width: number) => `<path d="${arrow}" stroke="${stroke}" stroke-width="${width}"/>`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" stroke-linecap="round" stroke-linejoin="round">${line(outline, 5)}${line(color, 2)}</svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 12 12, grab`
}

const kraftPrint = 'repeating-linear-gradient(45deg, rgba(0, 0, 0, 0.035) 0 2px, transparent 2px 5px)'

/** Colors of the tags, also offered for the papers. */
const tagColors = {
  pink: pastel.pink,
  mint: pastel.mint,
  sky: pastel.blue,
  lemon: pastel.yellow,
  coral: washed.burgundy,
  sage: washed.sage,
  periwinkle: washed.slate,
  butter: washed.mustard,
} as const

const penLine = 'rgba(90, 120, 140, 0.16)' // blue lines of the papers
const penLineStrong = 'rgba(90, 120, 140, 0.25)'

/**
 * Draws the torn bottom edge of a paper, as a CSS clip-path. The teeth keep
 * the same height whatever the height of the paper.
 * In: nothing. Out: the clip-path. Effects: none.
 */
function tornBottom(): string {
  const xs = [100, 95, 89, 82, 75, 68, 60, 52, 45, 37, 30, 22, 15, 7, 0]
  const depths = [9, 0, 7, 1, 8, 0, 7, 1, 8, 0, 7, 1, 8, 0, 7]
  const edge = xs.map((x, i) => `${x}% calc(100% - ${depths[i] ?? 0}px)`)
  return `polygon(0 0, 100% 0, ${edge.join(', ')})`
}

/**
 * Cuts a round notch in the middle of the left and right edges (ticket).
 * In: the radius of the notches, in pixels. Out: a CSS mask. Effects: none.
 */
function ticketMask(radius: number): string {
  const half = (side: string, x: string) =>
    `radial-gradient(circle at ${x} 50%, transparent ${radius}px, #000 ${radius + 0.5}px) ${side} / 51% 100% no-repeat`
  return `${half('left', '0')}, ${half('right', '100%')}`
}

const oldPrint = "'IM Fell English', Georgia, serif"

/** Height of a shelf of the home page and of its board, in pixels. */
const shelf = { height: 212, board: 12 } as const

export const theme = {
  surface: {
    app: tartan.forest, // plain color behind the wool (see theme/ambience.ts), also of the installed app
    windowSolid: cream.window, // pages, dialogs, dragged rows
    windowEdge: 'rgba(255, 255, 255, 0.7)',
    control: 'rgba(255, 255, 255, 0.6)', // text fields and menus
    hover: fade(ink.main, 0.06),
    selection: washed.mustard, // selected text
    bandCard: '#fbf9f4', // a book of the horizontal timeline: as light as the timeline, but opaque
    dropZone: fade(washed.sage, 0.3), // list of books while a book is over it
    planUndated: fade(ink.main, 0.07), // place of the books to read without a month
    backdrop: fade(tartan.forest, 0.55), // behind a dialog
  },
  text: {
    main: ink.main,
    muted: ink.secondary,
    error: ink.marginRed,
    success: '#4a5f3c',
    onPlaid: cream.paper, // written directly on the wool
  },
  action: {
    background: ink.main,
    hover: '#4a433c',
    text: cream.window,
  },
  line: {
    soft: fade(ink.main, 0.22),
    strong: ink.main,
    today: ink.marginRed, // current day on the timeline
    planned: ink.secondary, // grip that chooses the planned end of a reading
  },
  rating: {
    full: ink.main,
    empty: fade(ink.main, 0.35),
  },
  // Colors of the folder tabs of the navigation.
  tabTint: {
    burgundy: washed.burgundy,
    sage: washed.sage,
    mustard: washed.mustard,
    slate: washed.slate,
    blue: pastel.blue,
    pink: pastel.pink,
  },
  // Bars of the horizontal timeline, by book status.
  bandTint: {
    voulu: 'transparent',
    a_lire: fade(cream.window, 0.6),
    en_cours: washed.mustard,
    lu: washed.sage,
    dnf: washed.slate,
  },
  // Fake covers, for books without an image.
  coverTints: [washed.burgundy, washed.sage, washed.slate, washed.mustard],
  // Palette of the tags. Data stores only the keys (e.g. 'pink').
  tagPalette: tagColors,
  // Spines of the books on the home page, with a readable text color.
  spines: [
    { background: tartan.burgundy, text: cream.paper },
    { background: tartan.forest, text: tartan.cream },
    { background: tartan.midnight, text: tartan.cream },
    { background: '#5a3c4e', text: cream.paper },
    { background: '#4e6a5e', text: '#ffffff' },
    { background: washed.burgundy, text: ink.main },
    { background: washed.sage, text: ink.main },
    { background: washed.slate, text: ink.main },
    { background: washed.mustard, text: ink.main },
    { background: cream.paper, text: ink.main },
  ],
  // Soft light on the rounded middle of a spine.
  spineShade: 'linear-gradient(90deg, rgba(0, 0, 0, 0.16), rgba(255, 255, 255, 0.12) 45%, rgba(0, 0, 0, 0.1))',
  // Boards of the bookcase, one at the bottom of each shelf, and the shade
  // they throw on the shelf below.
  shelfBoards: `repeating-linear-gradient(180deg, ${fade(ink.main, 0.32)} 0, ${fade(ink.main, 0.16)} 12px, ${fade(ink.main, 0.16)} ${shelf.height - shelf.board}px, ${cream.rings} ${shelf.height - shelf.board}px, ${cream.rings} ${shelf.height}px)`,
  // Papers of the notebook.
  paper: {
    page: `radial-gradient(${penLine} 1px, transparent 1.2px) 0 0 / 18px 18px, ${cream.page}`,
    // Binding: a faint shade around each hole (see edges.holes, same tiles).
    rings: `radial-gradient(circle, ${fade(ink.main, 0.3)} 4px, transparent 6px) 0 0 / 100% 28px round, ${cream.rings}`,
    // What is printed on each paper, over its color (CSS `background-image`).
    prints: {
      grid: `linear-gradient(${penLine} 1px, transparent 1px), linear-gradient(90deg, ${penLine} 1px, transparent 1px)`,
      ruled: `linear-gradient(90deg, transparent 30px, ${fade(ink.marginRed, 0.45)} 30px 31px, transparent 31px), repeating-linear-gradient(180deg, transparent 0 23px, ${penLineStrong} 23px 24px)`,
      kraft: kraftPrint,
    },
    gridSize: '16px 16px',
    // The same prints, smaller, on the buttons that choose a paper.
    samples: {
      grid: `linear-gradient(${penLine} 1px, transparent 1px), linear-gradient(90deg, ${penLine} 1px, transparent 1px)`,
      ruled: `repeating-linear-gradient(0deg, transparent 0 7px, ${penLineStrong} 7px 8px)`,
      kraft: kraftPrint,
    },
    sampleGridSize: '8px 8px',
    // Color of each paper before the user chooses one.
    colorOf: { tint: cream.ruled, grid: cream.grid, ruled: cream.ruled, kraft: cream.kraft },
    // Colors offered for a paper. Data stores only the keys.
    colors: { white: '#fffdf8', cream: cream.paper, kraft: cream.kraft, ...tagColors },
    kraft: `${kraftPrint}, ${cream.kraft}`,
    muted: '#4a3f30', // muted text, readable on every paper color
    photo: '#fffdf8', // border of a picture
    corner: `linear-gradient(135deg, transparent 50%, ${fade(ink.main, 0.35)} 50%)`, // resize corner
    turnCorner: `linear-gradient(225deg, transparent 50%, ${fade(ink.main, 0.35)} 50%)`,
    turnCursor: turnCursor(ink.main, cream.paper), // a round arrow: CSS has none
    // What holds the papers, besides the tape (see theme/fasteners.ts).
    fasteners: drawFasteners({
      pin: ink.marginRed,
      clip: ink.main,
    }),
    tapes: ['#d9c48f', '#b9c6ad'], // one after the other
    // Papers of the user's own sections, one after the other.
    tints: [pastel.pink, pastel.mint, pastel.blue, pastel.yellow],
  },
  // Library cards of the reading statistics.
  libraryCard: {
    paper: '#fdfaf1',
    guide: '#ece3cc', // tab of a card that is behind
    margin: fade(ink.marginRed, 0.55), // red line
    rule: 'rgba(90, 120, 140, 0.32)', // blue lines
    stamp: fade('#8a2f2b', 0.82), // red ink
    date: fade('#3d4a78', 0.85), // blue ink of the date stamps
  },
  // Edges of the papers: clip-path or mask.
  edges: {
    tornBottom: tornBottom(),
    // Uneven ends of a torn piece of tape.
    tape: 'polygon(0 0, 4% 3%, 100% 0, 98% 12%, 100% 25%, 97.5% 40%, 100% 55%, 98% 70%, 100% 86%, 98.5% 100%, 2% 100%, 0 88%, 2% 72%, 0 58%, 2.5% 42%, 0 28%, 2% 14%)',
    // Holes punched in the binding: the window shows through. 'round' fits a
    // whole number of holes in the height, so that none is cut.
    holes: 'radial-gradient(circle, transparent 4px, #000 4.5px) 0 0 / 100% 28px round',
    corner: 'polygon(100% 0, 100% 100%, 0 100%)', // resize corner
    turnCorner: 'polygon(0 0, 100% 100%, 0 100%)',
    ticket: ticketMask(9),
    tagTorn:
      'polygon(0 8%, 6% 0, 13% 7%, 21% 1%, 30% 8%, 39% 0, 48% 6%, 57% 1%, 66% 8%, 75% 0, 84% 7%, 92% 1%, 100% 7%, 100% 92%, 94% 100%, 86% 94%, 77% 100%, 68% 93%, 59% 99%, 50% 94%, 41% 100%, 32% 93%, 23% 99%, 14% 94%, 6% 100%, 0 93%)',
    tagLabel: 'polygon(12px 0, 100% 0, 100% 100%, 12px 100%, 0 50%)',
  },
  // Shading of a cover's spine, on its left edge.
  coverSpine: 'linear-gradient(90deg, rgba(0, 0, 0, 0.35), rgba(255, 255, 255, 0.18) 55%, rgba(0, 0, 0, 0.12))',
  shadows: {
    window: '0 24px 60px rgba(0, 0, 0, 0.38)',
    tab: '1px 2px 2px rgba(0, 0, 0, 0.35), 4px 8px 12px rgba(0, 0, 0, 0.5)', // dark enough to show on the wool
    spine: '1px 0 2px rgba(0, 0, 0, 0.3)',
    notebook: '0 2px 0 rgba(0, 0, 0, 0.06), 0 10px 24px rgba(0, 0, 0, 0.14)',
    cover: '1px 2px 0 rgba(0, 0, 0, 0.15), 4px 8px 16px rgba(0, 0, 0, 0.22)',
    coverLifted: '1px 2px 0 rgba(0, 0, 0, 0.15), 8px 18px 26px rgba(0, 0, 0, 0.28)',
    // Used as `filter`, so the shadow follows the torn and notched edges.
    paper: 'drop-shadow(0 1px 0 rgba(0, 0, 0, 0.06)) drop-shadow(0 4px 5px rgba(0, 0, 0, 0.12))',
    paperLifted: 'drop-shadow(0 2px 0 rgba(0, 0, 0, 0.06)) drop-shadow(0 12px 12px rgba(0, 0, 0, 0.22))',
    libraryCard: '0 1px 0 rgba(0, 0, 0, 0.06), 0 6px 14px rgba(0, 0, 0, 0.13)',
    cardHole: `inset 0 2px 4px rgba(0, 0, 0, 0.35), 0 0 0 1px ${fade(ink.main, 0.14)}`,
    peek: '0 1px 4px rgba(0, 0, 0, 0.3)', // sheet sliding out of a book
    tape: '0 1px 2px rgba(0, 0, 0, 0.1)',
  },
  fonts: {
    title: oldPrint,
    body: "'Courier Prime', 'Courier New', monospace",
    tab: oldPrint, // folder tabs
  },
  fontSizes: {
    label: '12px', // capitals above a field
    missingVolume: '21px', // « + » in the place of a missing volume
    planCover: '10px', // title on a small fake cover
    cardStamp: '11px', // « Le mieux noté », on a library card
    cardDate: '17px', // date stamped on the card of a finished year
    cardTitle: '19px',
    small: '13px',
    body: '15px',
    cover: '18px', // title on a fake cover
    sectionTitle: '25px',
    bookTitle: '30px',
    title: '60px',
    brand: '30px',
    star: '28px', // rating stars
    icon: '18px',
    addTab: '38px', // « + » of the navigation
    tab: '19px', // folder tabs
    month: '21px', // on the horizontal timeline
  },
  fontWeights: {
    regular: 400,
    bold: 700,
  },
  lineHeights: {
    title: 1.1,
    body: 1.5,
    band: 1.25, // three lines beside a cover on the horizontal timeline
    paper: '24px', // matches the lines of the ruled paper
  },
  letterSpacing: {
    label: '2px',
    stamp: '4px',
    card: '1px', // call number and stamps of a library card
  },
  spacing: {
    xs: '4px',
    sm: '8px',
    md: '16px',
    lg: '24px',
    xl: '32px',
    xxl: '48px',
  },
  radii: {
    sm: '6px',
    control: '9px',
    window: '18px',
    notebook: '10px',
    tab: '0 14px 14px 0',
    addTab: '0 28px 28px 0', // half its height: round
    libraryCard: '5px',
    cardGuide: '9px 9px 0 0', // tab of a library card
    cover: '2px 6px 6px 2px',
    spine: '2px',
    pill: '999px',
  },
  opacity: {
    emptyMonth: 0.5, // name of a month without any planned book
    disabled: 0.5,
    planned: 0.5, // planned book on the horizontal timeline
    dragSource: 0.4, // place left by a book being dragged
    tagOff: '40%', // share of its color kept by a tag that is not chosen
  },
  motion: {
    fade: '120ms ease',
    lift: '250ms ease', // cover under the mouse
    stamp: '350ms ease-out', // « LU » stamp
    stampLands: 0.2, // seconds before it seems to touch the paper, for its sound
  },
  transforms: {
    coverLifted: 'translateY(-8px) rotate(-1.5deg)',
    peekOut: 'translateY(-50px)', // sheet sliding out of a book
    // The spine is upside down (its text reads upwards): down is up.
    spineLifted: 'translateY(8px)',
    stamp: 'rotate(-8deg)',
    stampStart: 'rotate(-14deg) scale(1.7)',
    cardStamp: 'rotate(-4deg)',
    // Uneven dates of a loan slip, one after the other.
    cardDates: [
      'rotate(-3deg)',
      'rotate(2deg) translateX(4px)',
      'rotate(-1deg) translateX(-5px)',
      'rotate(4deg) translateX(3px)',
      'rotate(-4deg)',
      'rotate(1deg) translateX(4px)',
    ],
    tapes: ['rotate(-3deg)', 'rotate(4deg)', 'rotate(-5deg)'],
    // Fixed tilts of the papers and of the tags.
    papers: ['rotate(0.8deg)', 'rotate(-1deg)', 'rotate(1.2deg)', 'rotate(-1.4deg)', 'rotate(0.6deg)'],
    tags: ['rotate(-2deg)', 'rotate(-1.5deg)', 'rotate(-0.5deg)', 'rotate(1deg)', 'rotate(1.5deg)', 'rotate(2deg)'],
  },
  // Tighter sizes for a narrow window, such as half the screen of a laptop.
  narrow: {
    window: '(max-width: 1100px)', // media query
    windowMargin: '20px',
    windowPadding: '28px 24px',
    stampSpace: '44px', // kept free above the tags, for the « LU » stamp
    navWidth: '146px',
    brandMargin: '14px 8px 24px',
    brandSize: '22px',
    tabWidth: '128px',
    tabActiveWidth: '138px',
    tabHoverWidth: '133px',
    tabSmallWidth: '112px',
    tabSmallHoverWidth: '117px',
    tabPadding: '14px 10px',
    sheetAsideWidth: '180px',
    searchMinWidth: '200px', // search of « Mes livres »
    columnsGap: '20px', // between the two columns of the book page
  },
  layout: {
    appMinWidth: '720px',
    windowMargin: '44px', // wool around the window
    windowPadding: '40px 48px',
    framedPadding: '20px 28px 28px', // the same inside the engraved border
    navWidth: '232px',
    navTop: '14px', // wool above the name of the app
    navBottom: '28px', // window below the last tab: more than its rounded corner
    addTabGap: '32px', // wool between the main tabs and the « + »
    addTabWidth: '58px',
    addTabActiveWidth: '66px', // also under the mouse
    addTabHeight: '56px',
    tabWidth: '170px',
    tabActiveWidth: '186px',
    tabHoverWidth: '178px',
    tabSmallWidth: '144px',
    tabSmallHoverWidth: '152px',
    tabPadding: '14px 18px',
    contentMaxWidth: '760px', // search, add-a-book form, settings
    sheetAsideWidth: '230px', // left column of the book page
    summaryLines: 8, // lines of the publisher's summary before it is cut
    ringsWidth: '26px',
    coverSpineWidth: '10px',
    coverThumbWidth: '48px', // cover in the search results
    coverThumbSpineWidth: '4px',
    coverBandWidth: '36px', // cover on the horizontal timeline
    coverPreviewWidth: '96px', // cover preview in the add-a-book form
    coverModalWidth: '180px', // cover in the book preview and on its page
    coverTextPadding: '14px 12px 14px 20px', // title on a fake cover
    bookGridColumnMin: '140px', // narrowest column of the book grid
    modalMaxWidth: '640px', // confirmations
    gridTitleLines: 2, // lines of a title in the book grid before it is cut
    // Miniature of the reading sheet, sliding out of a book of the grid.
    // Numbers are pixels, used in computations.
    peekInset: 5, // narrower than the cover, on each side
    peekHeight: 130, // the bottom stays behind the cover
    peekMaxTilt: 2, // in degrees, to the left or to the right
    coverAspectRatio: '2 / 3', // every cover, real or fake
    controlHeight: '42px', // text fields and menus
    checkboxSize: '20px',
    sliderWidth: '260px',
    textAreaMinHeight: '120px',
    paperTextMinHeight: '72px', // text alone on a paper of the notebook
    blockTextMinHeight: '24px', // one text among several: one line
    colorSwatchSize: '28px', // color choices of a tag or category
    swatchBorderWidth: '2px', // outline of the chosen color or shape
    shapeSampleWidth: '44px', // tag shape in the shape choices
    dropZoneMinHeight: '80px', // empty list of books, still a drop target
    // Reading plan (« TBR »), under the timeline. Numbers are pixels, used in computations.
    planMonthWidth: 196, // two covers side by side
    planMonthHeight: '150px', // a row of covers and a half, then the month scrolls
    planTbrWidth: '262px', // books without a month, three covers side by side
    planCoverWidth: '60px',
    planCoverTextPadding: '6px 5px 4px 10px',
    selectedOutline: '3px', // around the selected book
    dropZoneBorderWidth: '2px', // dashed outline of a list of books
    // Library cards of the reading statistics.
    cardMarginWidth: '104px', // left of the red line: call number, months, dates
    cardGutter: '18px', // right of the red line
    cardHeadMinHeight: '44px',
    cardHoleSize: '24px',
    cardHoleBottom: '14px',
    cardFootHeight: '54px', // room for the hole
    cardGuidePadding: '6px 22px',
    cardGuideLift: '3px', // the tab of the card shown is taller
    cardRowMinHeight: '34px',
    cardFactsMinWidth: '280px', // then the two halves of a card stack
    cardListMinWidth: '180px', // languages, authors and tags
    cardStampBorder: '2px',
    cardStampPadding: '2px 7px',
    cardDatePadding: '6px 12px',
    // Sagas view.
    sagaNameWidth: '172px', // name of a saga, on the left of its covers
    sagaHeadHeight: '124px', // the name is centered beside one row of covers
    sagaVolumeWidth: '66px', // a cover (planCoverWidth) and « À acheter » below it
    sagaVolumeGap: '14px 8px', // between two rows, then between two covers
    sagaTotalWidth: '90px', // field « Nombre de tomes »
    sagaTotalColumn: '170px', // the same field in the window « Nouvelle saga »
    sagaVolumeFieldWidth: '54px', // number of a book in this window
    sagaDialogMaxHeight: '90vh', // then its content scrolls
    // Horizontal timeline. Numbers are pixels, used in computations.
    bandDayWidth: 10,
    bandBookMinWidth: 210, // room for a cover and the start of a title
    bandRowHeight: 88, // a book and the gap below it
    bandBookHeight: '76px', // the cover and title, a gap, then the bar
    bandCardHeight: '64px', // the cover and title alone
    bandBarHeight: '9px', // bar as long as the reading
    bandMinRows: 2,
    bandPlannedWidth: 44, // a planned book: its cover alone
    bandHeaderHeight: '56px',
    bandTicks: [5, 10, 15, 20, 25], // days written under each month
    bandMarkWidth: '2px', // line of today and of the drop day
    bandScrollSpeed: 900, // at the very edge, during a drag, in pixels per second
    bandHandleSize: '20px', // area to grab at the end of a reading in progress
    bandGripWidth: '5px', // its visible part
    bandGripHeight: '17px',
    bandActionLeft: '48px', // « Commencer » and « Terminer », under the dates
    bandActionBottom: '15px',
    // Bookcase of the home page. Numbers are pixels, used in computations.
    shelfHeight: shelf.height,
    shelfBoardHeight: shelf.board,
    minShelves: 3,
    casePadding: '12px 12px 0',
    spineMinWidth: 30,
    spineMaxWidth: 58,
    spineTitleChars: 17, // longest title and author on one line
    spineTitleMax: 46, // longest title on several lines, then cut
    spineHeights: ['158px', '166px', '174px', '182px'],
    spinePadding: '18px 0',
    spineLinesHeight: '4px',
    spineLinesInset: '8px',
    focusWidth: '2px',
    focusOffset: '2px',
    iconStroke: 1.5, // thin line of the icons
    // Notebook: a dense collage, where each paper overlaps the previous one.
    stickerRowMinHeight: '40px', // tags not glued on the page
    stampSpace: '110px', // kept free on its right for the « LU » stamp
    blockFrame: '12px', // edge that moves a text of a paper: half a ruled line
    blockMinWidth: 80, // narrowest text of a paper, in pixels
    ruledLine: 24, // distance between two lines of the ruled paper, in pixels
    pieceMinWidth: 150, // narrowest paper or picture, in pixels
    cornerSize: '20px', // resize corner of a paper
    dragScrollEdge: 60, // edge that scrolls the page or the timeline during a drag, in pixels
    frontLevel: 100000, // above every piece of the page
    newPieceWidth: 0.45, // new paper or picture, share of the page
    photoPadding: '10px 10px 6px',
    pagePadding: '26px 26px 40px',
    pageFreeSpace: '120px', // always empty below the pieces, to click on
    floatingPanelMaxWidth: '640px',
    floatingPanelEdge: 16, // gap kept with the edges of the window, in pixels
    paperWidths: ['96%', '92%', '88%', '94%', '90%'],
    paperPadding: '18px 20px 24px',
    ruledPadding: '31px 20px 24px 42px', // the text sits on the lines, drawn every 24px from the top
    paperPanelTop: '58px', // panel that chooses the paper, below the title
    paperPanelWidth: 374, // every color on one row, in pixels
    paperPanelPadding: '12px',
    kraftPadding: '20px 28px',
    tapeWidth: '92px',
    tapeHeight: '26px',
    tapeTop: '-14px',
    tapeLefts: ['40%', '12px', '68%'],
    clipLefts: ['46%', '1px', '75%'], // in the margin of the paper, beside its title
    stampBorderWidth: '3px',
    stampRight: '20px',
    stampTop: '14px',
    stampPadding: '4px 14px',
    tagPadding: '6px 14px',
    tagLabelPadding: '6px 14px 6px 22px',
    tagEyelet: '6px',
    tagEyeletLeft: '10px',
  },
} as const

/** The same shape with any value: « #7a2a2a » becomes « a text ». */
type Widen<T> = T extends string
  ? string
  : T extends number
    ? number
    : T extends boolean
      ? boolean
      : T extends readonly string[]
        ? readonly string[]
        : { readonly [K in keyof T]: Widen<T[K]> }

/** The shape of the theme, for the components. */
export type AppTheme = Widen<typeof theme>
