// Look of the Objectifs page: a quilt of winter wools, with smooth windows
// laid on it. The colors and fonts shared by the app are in theme/theme.ts.

import folds from '../textures/plis.webp'
import bordeaux from './bordeaux.webp'
import seam from './couture.webp'
import miel from './miel.webp'
import nuit from './nuit.webp'
import rouille from './rouille.webp'
import sapin from './sapin.webp'
import tartan from './tartan.webp'
import tweed from './tweed.webp'

/** A fabric that repeats, shown at half its size so that it stays sharp. In:
 * its picture and the size on screen. Out: a CSS background. Effects: none. */
function fabric(image: string, size: string): string {
  return `url("${image}") 0 0 / ${size}`
}

const wool = '400px'

/** The quilt itself. The pictures come from tools/quilt.py. */
export const quilt = {
  binding: fabric(bordeaux, wool),
  bindingWidth: '11px',
  radius: '10px',
  shadow: '0 1px 0 rgba(60, 30, 20, 0.5), 0 3px 4px rgba(0, 0, 0, 0.22), 0 12px 26px rgba(0, 0, 0, 0.24)',
  folds: `url("${folds}") 0 0 / 100% 100%`,
  foldsOpacity: 0.6,
  // Wools of the goals, one after the other.
  wools: [tweed, tartan, rouille, sapin, nuit].map((image) => fabric(image, wool)),
  // Plain pieces: beside a goal left alone, then the row at the bottom.
  plain: fabric(miel, '240px'),
  scraps: [
    { fabric: fabric(miel, '240px'), columns: 3 },
    { fabric: fabric(tartan, wool), columns: 4 },
    { fabric: fabric(bordeaux, wool), columns: 2 },
    { fabric: fabric(tweed, wool), columns: 3 },
  ],
  scrapHeight: '70px',
  seam: `url("${seam}") 40 / 20px round`,
  seamWidth: '20px',
  patchPadding: '24px',
  // Below this width of the quilt, the goals go one under the other.
  oneColumn: '(max-width: 680px)',
} as const

/** A window laid on the wool. */
export const goalWindow = {
  padding: '20px 20px 22px',
  radius: '10px',
  shadow: '0 0 0 1px rgba(60, 40, 20, 0.16), 0 2px 4px rgba(15, 10, 5, 0.35), 0 10px 22px rgba(15, 10, 5, 0.42)',
  titleGap: '2px 10px',
  progressSize: '12px',
  editRoom: '30px', // kept for the pencil, in the corner
} as const

/** The twelve boxes of a monthly goal. */
export const monthBox = {
  gap: '8px 5px',
  padding: '5px 6px 8px',
  line: '1px solid rgba(90, 70, 50, 0.22)',
  radius: '5px',
  background: '#fffdf8',
  current: '#f5e6b0',
  faded: 0.55,
  nameSize: '11px',
  coverWidth: '36px',
  coverEdge: '9px', // least part shown of a cover under another
  gridGap: '2px', // between small covers
  maxSlots: 4, // empty places drawn for the books still to read
  tick: { size: '22px', offset: '-4px', font: '15px', shadow: '0 1px 2px rgba(0, 0, 0, 0.25)' },
  tickColors: ['#c9d29a', '#e3cf94', '#a9c4dd', '#e9a9a4'],
} as const

/** Place of a book still to read. */
export const emptySlot = {
  line: '1px dashed rgba(42, 38, 34, 0.4)',
  radius: '2px',
} as const

const stampEdge = '#fffaf0'

/** Covers of a yearly goal, as postage stamps. */
export const stamps = {
  column: '38px',
  gap: '10px 8px',
  margin: '26px 0 0',
  padding: '4px',
  background: `radial-gradient(circle at 50% 50%, transparent 1.6px, ${stampEdge} 1.9px) -3px -3px / 6px 6px, linear-gradient(${stampEdge}, ${stampEdge}) center / calc(100% - 5px) calc(100% - 5px) no-repeat`,
  shadow: 'drop-shadow(0 1px 1.5px rgba(60, 40, 15, 0.3))',
  tilts: ['rotate(-1.4deg)', 'rotate(0.7deg)', 'rotate(-0.7deg)', 'rotate(1.4deg)', 'rotate(0deg)'],
  maxSlots: 100, // empty places drawn, whatever the goal
} as const

/** Seal « 38 sur 50 », across the top of its window. */
export const seal = {
  size: '78px',
  top: '-20px',
  right: '50px',
  background: '#7a2a2a',
  color: '#fbf5e8',
  shadow: 'inset 0 0 0 5px #8d3a38, inset 0 0 0 6px rgba(40, 8, 8, 0.35), 0 3px 6px rgba(30, 10, 5, 0.4)',
  tilt: 'rotate(-6deg)',
  countSize: '27px',
  textSize: '11px',
} as const

/** Boxes ticked by hand or by the app, drawn with a pen. */
export const tickBox = {
  size: '18px',
  line: '1.5px solid #5b544b',
  radius: '3px 2px 4px 2px',
  tilt: 'rotate(-2deg)',
  pen: '#7a2a2a',
  penWidth: 2.6,
  penSize: '24px',
  drawing: 'M4 13c2 2 3.500 4 5 6.500C12 13 16 7 22 3',
  struck: 'rgba(122, 42, 42, 0.6)',
  rowHeight: '38px',
  rowGap: '10px',
  fontSize: '14px',
} as const

/** The four papers that choose the kind of a goal. */
export const kindPapers = {
  gap: '16px',
  minHeight: '118px',
  padding: '14px 8px 12px',
  drawingHeight: '48px',
  drawingGap: '6px',
  numberSize: '38px',
  bookWidth: '24px',
  bookColors: ['#6d2230', '#d9a49a', '#24364f'],
  shadow: '0 2px 5px rgba(60, 40, 15, 0.25)',
  outline: '3px',
  tilts: ['rotate(-1.5deg)', 'rotate(1deg)', 'rotate(-0.8deg)', 'rotate(1.6deg)'],
} as const
