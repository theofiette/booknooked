// The handmade part of the look: engraved border, illuminated
// initials, stickers, gingham tape and the scrap with a quote. The colors
// and fonts are in theme/theme.ts.

import type { AppPath } from '../../app/routes'
import corner from './ornaments/coin.svg'
import side from './ornaments/frise-cote.svg'
import row from './ornaments/frise.svg'
import paper from './ornaments/papier.webp'
import patina from './ornaments/patine.webp'
import ange from './stickers/ange.webp'
import astrolabe from './stickers/astrolabe.webp'
import bruyere from './stickers/bruyere.webp'
import chateau from './stickers/chateau.webp'
import cle from './stickers/cle.webp'
import colombes from './stickers/colombes.webp'
import comete from './stickers/comete.webp'
import couronne from './stickers/couronne.webp'
import cygne from './stickers/cygne.webp'
import digitale from './stickers/digitale.webp'
import dragon from './stickers/dragon.webp'
import enveloppe from './stickers/enveloppe.webp'
import etoiles from './stickers/etoiles.webp'
import faisans from './stickers/faisans.webp'
import fee from './stickers/fee.webp'
import glycine from './stickers/glycine.webp'
import lapin from './stickers/lapin.webp'
import licorne from './stickers/licorne.webp'
import lune from './stickers/lune.webp'
import papillonBleu from './stickers/papillon-bleu.webp'
import papillonCorail from './stickers/papillon-corail.webp'
import rose from './stickers/rose.webp'
import soleil from './stickers/soleil.webp'

const gold = '#a57c34'
const parchment = '#e6d8ae'

/** Place of the border of the window: its gap with the edge, its width, and
 * where the content starts. */
export const frame = { margin: '7px', band: '36px', content: '45px' } as const

/** The border itself. Its drawings come from tools/engrave.mjs; 'round'
 * fits a whole number of patterns in each side. */
export const engraving = {
  corner: `url("${corner}") 0 0 / 100% 100%, ${parchment}`,
  row: `url("${row}") 0 0 / auto 100% round, ${parchment}`,
  side: `url("${side}") 0 0 / 100% auto round, ${parchment}`,
  radius: '11px',
  outerLine: `1.5px solid ${gold}`,
  innerLine: `1px solid ${gold}`,
} as const

/** A word of a page title that starts with an illuminated initial. */
export const titleWord = {
  initialSize: '1.27em',
  gap: '0.1em',
  drop: '-0.32em', // below the line of the text
  shadow: 'drop-shadow(0 2px 2px rgba(0, 0, 0, 0.2))',
} as const

/** Drawing of the initials, on a square of 60. One corner of the foliage is
 * drawn, then turned four times. The colors are faded like those of the
 * stickers, and `patina` lies over the letter: see tools/patina.py. */
export const initial = {
  border: '#ae8541',
  gold: '#e9d098',
  edge: '#624822',
  foliage: '#c3a564',
  berries: ['#d1a18a', '#dac083'],
  stems: 'M6 6C16 6 22 12 20 20C18 26 10 24 12 18M6 6C6 16 12 22 20 20',
  patina,
  leaf: 'M24 14q4-5 6 1q-4 3-6-1',
} as const

const burgundy = '#79372f'
const grounds: Readonly<Partial<Record<string, string>>> = { A: '#2f3438', C: '#3a402e', L: '#3a402e' }

/**
 * Gives the color behind an initial.
 * In: the capital letter. Out: a CSS color. Effects: none.
 */
export function initialGround(letter: string): string {
  return grounds[letter] ?? burgundy
}

/**
 * Turns the patina, so that two letters are not worn in the same places.
 * In: the capital letter. Out: an angle in degrees, 0, 90, 180 or 270; always
 * the same for a letter. Effects: none.
 */
export function patinaAngle(letter: string): number {
  return (letter.charCodeAt(0) % 4) * 90
}

/** Status tabs of « Mes livres », between two golden lines. */
export const statusRow = {
  line: '#b58a3c',
  lineWidth: '1px 0',
  padding: '6px 8px',
  fontSize: '18px',
  marker: 'linear-gradient(transparent 48%, #cfdc9a 48% 82%, transparent 82%)',
} as const

/** Every sticker is cut out of paper: a small shadow under its edge. */
export const sticker = {
  shadow: 'drop-shadow(0 1px 1px rgba(0, 0, 0, 0.2)) drop-shadow(0 3px 4px rgba(0, 0, 0, 0.18))',
} as const

/** Where a sticker goes, from the edges of the window. */
export interface StickerPlace {
  image: string
  width: number // in pixels
  transform: string
  needs: string // media query: the sticker is hidden in a smaller window
  atTop?: true // it leaves once the page is scrolled: the content would go under it
  maxWidth?: string // the sticker shrinks to fit a narrow window
  maxHeight?: string // the same, in a low window
  top?: string
  right?: string
  bottom?: string
  left?: string
}

/** Scroll of a page, in pixels, after which the stickers of its top leave. */
export const topStickersLeave = 8

const always = '(min-width: 0)'

/** On the wool, halfway between the « + » tab and « Réglages ». */
const onWool = {
  top: 'calc((100% + 315px) / 2)',
  maxHeight: 'calc(100vh - 599px)', // smaller in a low window, clear of the tabs
  needs: '(min-height: 655px) and (min-width: 1101px)', // no room beside the tabs of a narrow window
} as const

/** Moves a sticker a little up or down on the wool, when the window is high
 * enough to leave room for it. */
const nudge = 'clamp(0px, (100vh - 800px) / 4, 24px)'

const moon: StickerPlace = {
  image: lune, width: 124, top: '-28px', right: '-8px', transform: 'rotate(14deg)', needs: '(min-width: 880px)', // clear of the arrow to the next year
}
const heather: StickerPlace = {
  image: bruyere, width: 78, bottom: '66px', left: '-22px', transform: 'rotate(-8deg)', needs: always,
}
const dragonOnWool: StickerPlace = {
  image: dragon, width: 168, left: 'calc(100% + 46px)', transform: `translateY(calc(-50% + ${nudge}))`, ...onWool,
}

/** Stickers of each page. They sit in the same areas on every page, with a
 * small shift and tilt of their own, so that they do not line up exactly from
 * one page to the next. Rights: see stickers/SOURCES.md. */
export const pageStickers: Readonly<Partial<Record<AppPath, readonly StickerPlace[]>>> = {
  '/': [moon, heather, dragonOnWool],
  '/livres': [
    { image: soleil, width: 124, top: '-30px', right: '12px', transform: 'rotate(-3deg)', needs: always, atTop: true },
    { image: lapin, width: 112, bottom: '82px', left: '-42px', transform: 'rotate(-2deg)', needs: always },
    { image: chateau, width: 172, left: 'calc(100% + 42px)', transform: `translateY(calc(-50% - ${nudge})) rotate(-2deg)`, ...onWool },
  ],
  '/livres/:id': [
    { image: cygne, width: 112, top: '-26px', right: '18px', transform: 'rotate(-4deg)', needs: always, atTop: true },
    { image: astrolabe, width: 146, left: 'calc(100% + 62px)', transform: `translateY(calc(-50% + ${nudge})) rotate(10deg)`, ...onWool },
  ],
  '/objectifs': [
    { image: comete, width: 158, top: '-30px', right: '6px', transform: 'rotate(2deg)', needs: always },
    { image: fee, width: 112, bottom: '58px', left: '-40px', transform: 'rotate(-1deg)', needs: always },
    { image: ange, width: 150, left: 'calc(100% + 58px)', transform: `translateY(calc(-50% - ${nudge})) rotate(-2deg)`, ...onWool },
  ],
  '/chronologie': [
    { image: colombes, width: 176, top: '-22px', right: '48px', transform: 'rotate(-2deg)', needs: always },
    { image: glycine, width: 96, top: '100px', left: '-34px', transform: 'rotate(-1deg)', needs: always },
    { image: papillonBleu, width: 168, left: 'calc(100% + 26px)', transform: `translateY(calc(-50% + ${nudge})) rotate(2deg)`, ...onWool },
  ],
  '/ajouter': [
    { image: digitale, width: 110, top: '-20px', right: '62px', transform: 'rotate(6deg)', needs: '(min-width: 1320px)' },
    { image: rose, width: 98, bottom: '94px', left: '-36px', transform: 'rotate(-2deg)', needs: always },
    { image: etoiles, width: 104, bottom: '78px', right: '82px', transform: 'rotate(-6deg)', needs: '(min-width: 1320px)' },
    { image: cle, width: 120, left: 'calc(100% + 82px)', transform: `translateY(calc(-50% - ${nudge})) rotate(-4deg)`, ...onWool },
  ],
  '/reglages': [
    { image: couronne, width: 108, top: '-36px', right: '36px', transform: 'rotate(5deg)', needs: always },
    { image: faisans, width: 114, bottom: '70px', left: '-54px', transform: 'rotate(1deg)', needs: always },
    { image: licorne, width: 220, bottom: '46px', right: '86px', transform: 'none', maxWidth: 'calc(50vw - 500px)', needs: '(min-width: 1400px)' },
    { image: enveloppe, width: 140, left: 'calc(100% + 72px)', transform: `translateY(calc(-50% + ${nudge})) rotate(-3deg)`, ...onWool },
  ],
}

/** Height of the gingham tape on the left edge, page by page. */
export const tapeTops: Readonly<Partial<Record<AppPath, string>>> = {
  '/': '300px',
  '/livres': '326px',
  '/objectifs': '282px',
  '/chronologie': '340px',
  '/ajouter': '312px',
  '/reglages': '290px',
}

/** Black and white gingham tape, across the left edge of the window. */
export const gingham = {
  background:
    'linear-gradient(90deg, rgba(42, 38, 34, 0.42) 50%, transparent 50%) 0 0 / 12px 12px, linear-gradient(rgba(42, 38, 34, 0.42) 50%, transparent 50%) 0 0 / 12px 12px, rgba(250, 246, 238, 0.9)',
  edges:
    'polygon(0 0, 4% 3%, 100% 0, 98% 12%, 100% 25%, 97.5% 40%, 100% 55%, 98% 70%, 100% 86%, 98.5% 100%, 2% 100%, 0 88%, 2% 72%, 0 58%, 2.5% 42%, 0 28%, 2% 14%)',
  left: '-16px',
  width: '30px',
  height: '110px',
  tilt: 'rotate(2deg)',
} as const

/**
 * Tears the four edges of a paper of any size, always in the same way.
 * In: the depth of the teeth, in pixels; where to start in the series of
 * teeth, for another tear; how many teeth along the top and along a side (fewer
 * for a small paper). Out: a clip-path. Effects: none.
 */
function tornEdges(depth: number, start = 0, across = 44, down = 14): string {
  // A small fixed series of irregular depths, from 0 to 1.
  const teeth = [0.1, 0.8, 0.3, 1, 0, 0.6, 0.2, 0.9, 0.4, 0.7, 0, 0.5]
  const at = (i: number) => ((teeth[(i + start) % teeth.length] ?? 0) * depth).toFixed(1)
  const points: string[] = []
  for (let i = 0; i <= across; i += 1) points.push(`${((i / across) * 100).toFixed(1)}% ${at(i)}px`)
  for (let i = 1; i < down; i += 1) points.push(`calc(100% - ${at(i * 5)}px) ${((i / down) * 100).toFixed(1)}%`)
  for (let i = across; i >= 0; i -= 1) points.push(`${((i / across) * 100).toFixed(1)}% calc(100% - ${at(i * 7 + 3)}px)`)
  for (let i = down - 1; i > 0; i -= 1) points.push(`${at(i * 5 + 2)}px ${((i / down) * 100).toFixed(1)}%`)
  return `polygon(${points.join(', ')})`
}

/** Scrap of an old page, beside the title of « Mes livres ». */
export const quoteScrap = {
  width: '380px',
  margin: '10px 64px 0 0', // clear of the moon
  // In a wide window, the tabs go up beside the scrap.
  wide: '(min-width: 1400px)',
  wideMargin: '10px 64px -72px 0',
  tilt: 'rotate(-1.2deg)',
  shadow: 'drop-shadow(0 1px 1px rgba(0, 0, 0, 0.18)) drop-shadow(0 3px 5px rgba(0, 0, 0, 0.16))',
  padding: '16px 48px 18px 26px',
  narrowPadding: '16px 14px 36px 16px', // the butterfly goes under the text
  paper: 'linear-gradient(100deg, #ece0bd, #e6d8b0)',
  edges: tornEdges(4),
  ink: '#3d3327',
  sourceFont: "'IM Fell English SC', 'IM Fell English', Georgia, serif",
  sourceSize: '13px',
  sourceSpacing: '1.5px',
  textSize: '18px',
  lineHeight: '23px',
  lines: 4, // then cut
  tape: { top: '-14px', left: '37%', width: '90px', height: '26px', tilt: 'rotate(4deg)' },
  butterfly: { image: papillonCorail, right: '-26px', bottom: '-34px', width: '88px', tilt: 'rotate(10deg)' },
} as const

/** Bookmark of a saga: a strip of handmade paper, torn by hand, whose white
 * core shows along the tears. Each saga keeps the same tilt and tear. */
export const bookmark = {
  core: '#fffaf0',
  coreSpread: '-2px',
  paper: `url("${paper}") 0 0 / 260px`, // drawn by us
  inset: '2px',
  shadow: 'drop-shadow(0 1px 1px rgba(60, 40, 15, 0.22)) drop-shadow(0 4px 6px rgba(60, 40, 15, 0.14))',
  padding: '20px 20px 16px 28px',
  tears: [
    { core: tornEdges(3), paper: tornEdges(4, 5) },
    { core: tornEdges(3, 4), paper: tornEdges(4, 9) },
    { core: tornEdges(3, 7), paper: tornEdges(4, 2) },
  ],
  // The same tears on the small bookmark of a book's page.
  smallTears: [
    { core: tornEdges(3, 0, 15, 8), paper: tornEdges(4, 5, 15, 8) },
    { core: tornEdges(3, 4, 15, 8), paper: tornEdges(4, 9, 15, 8) },
    { core: tornEdges(3, 7, 15, 8), paper: tornEdges(4, 2, 15, 8) },
  ],
  smallPadding: '16px 14px 15px 16px',
  smallMargin: '0 -4px', // a little wider than the fields below
  tilts: ['rotate(-0.35deg)', 'rotate(0.2deg)', 'rotate(-0.15deg)', 'rotate(0.35deg)', 'rotate(0deg)'],
} as const

const brownInk = '#54341c'
const goalPaper = '#f1dfc3'

/** Draws a goal's box as a CSS background. In: whether it is ticked. Out: a
 * `url()`. Effects: none. */
function tickBox(ticked: boolean): string {
  const tick = '<path d="M5 14c2 2 3.5 3.5 5 6C12.5 14 17 8 22 3" fill="none" stroke="#7a2a2a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'
  return `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 1.5 24 24"><rect x="3.7" y="6.2" width="14.6" height="14.6" rx="2" fill="none" stroke="${brownInk}" stroke-width="1.4"/>${ticked ? tick : ''}</svg>`,
  )}") 0 0 / 100% 100%`
}

/** Sheet of the goals: old paper, ruled in brown ink. */
export const goalSheet = {
  ink: brownInk,
  mutedInk: '#6d4a2c',
  background: `radial-gradient(ellipse at 50% 45%, transparent 55%, rgba(150, 95, 35, 0.17)), radial-gradient(circle at 12% 88%, rgba(150, 95, 35, 0.14), transparent 22%), linear-gradient(rgba(253, 244, 226, 0.62), rgba(253, 244, 226, 0.62)), url("${paper}") 0 0 / 260px`,
  shadow: '0 1px 1px rgba(60, 40, 15, 0.3), 0 7px 12px rgba(60, 40, 15, 0.2)',
  padding: '48px 54px',
  narrowPadding: '44px 40px',
  gap: '28px 32px',
  frame: {
    outer: `2.2px solid ${brownInk}`,
    outerInset: '18px',
    inner: `1px solid ${brownInk}`,
    innerInset: '24px',
  },
  rule: `1px solid ${brownInk}`,
  ruleGap: '24px',
  toolsRoom: '64px', // handle and pencil, at the right of a name
  dragged: { padding: '12px 16px', tilt: 'rotate(-0.6deg)', shadow: '0 2px 3px rgba(60, 40, 15, 0.25), 0 14px 24px rgba(60, 40, 15, 0.28)' },
  tick: { size: '24px', box: tickBox(false), boxTicked: tickBox(true) },
  // Months of a goal: dots along a line.
  months: {
    dot: '13px',
    dotBorder: `1.4px solid ${brownInk}`,
    empty: goalPaper,
    reached: `radial-gradient(circle, ${brownInk} 3.5px, ${goalPaper} 4.5px)`,
    currentRing: `1px solid ${brownInk}`,
    currentRingGap: '3px',
    line: `1.3px solid ${brownInk}`,
    lineTop: '6px', // through the middle of the dots
    pile: '16px', // what shows of a cover under the next one
    coversHeight: '58px', // one cover, so that a month without any keeps its place
    narrowWordSpacing: '-0.35em', // of « 3 sur 2 », in a narrow window
  },
  // Covers standing on ruled lines, then the numbers of the books to come.
  row: { cell: '46px', height: '66px', line: `1.2px solid ${brownInk}`, numberGap: '7px' },
  maxNumbers: 100, // above, the places to come are not drawn
  listLine: '1px solid rgba(84, 52, 28, 0.6)',
  listRow: '46px',
} as const

const burgundyThread = 'rgba(122, 42, 42, 0.6)'

/** Handmade tags: stitched labels with a string, and torn papers with a
 * white edge. */
export const tags = {
  seam: `1.3px dashed ${burgundyThread}`,
  seamInset: '-5px',
  labelPadding: '7px 14px 7px 30px',
  labelRadius: '11px 3px 3px 11px',
  // Eyelet and its string, which goes past the left end of the label.
  string: `url("data:image/svg+xml,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="26" viewBox="-11 0 32 26"><circle cx="15" cy="15" r="5" fill="#c9a974" stroke="#8a6c3c"/><circle cx="15" cy="15" r="2.5" fill="#f5ecd6"/><path d="M15 15C4 4-4 7-9 1M15 15C5 12-2 17-10 11" fill="none" stroke="#a88a58" stroke-width="1.6" stroke-linecap="round"/></svg>',
  )}")`,
  stringPlace: { top: '1px', left: '-11px', width: '32px', height: '26px' },
  stringRoom: '11px', // so that the string never lies on the tag before
  tornEdge: '#fffdf8',
  tornInset: '3px 4px',
  tornPadding: '8px 18px',
} as const
