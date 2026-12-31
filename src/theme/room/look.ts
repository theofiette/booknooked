// Look of the 3D room of the home page: colors, lights, moves and the text
// laid over it. Apart from theme.ts, because only the home page needs it.
// In the room, 2.2 units are 1 metre; x goes right, y up, z toward us.

import type { Fabric } from '../../domain/fabric'

/** What is written over the room. */
export const overlay = {
  background: '#15100c', // while the room loads
  text: '#faf6ee',
  textShadow: '0 2px 12px rgba(0, 0, 0, 0.85)',
  titleSize: '38px',
  titleMinWidth: '9.2em', // the arrows stay in place from one year to the next
  top: '18px',
  gap: '14px',
  button: 'rgba(20, 13, 9, 0.5)',
  buttonHover: 'rgba(20, 13, 9, 0.8)',
  buttonSize: '44px',
  iconSize: '20px',
  soundLeft: '18px', // sound button, in the corner without a sticker
  // Shade behind the title when the books come under it.
  veil: 'linear-gradient(rgba(12, 8, 5, 0.93) 45%, rgba(12, 8, 5, 0))',
  veilInset: '-18px 0 -52px',
  veilFade: '500ms',
  reveal: '800ms', // the room appears
  flatPadding: '96px 48px 40px', // plain bookcase, when 3D is not available
} as const

/** Paper tag of the book under the mouse. */
export const bookTag = {
  background: '#f3ecda',
  text: '#2a2622',
  border: '3px double #2a2622',
  shadow: 'drop-shadow(0 6px 8px rgba(0, 0, 0, 0.5))',
  padding: '12px 16px 11px',
  maxWidth: '270px',
  titleSize: '19px',
  fade: '120ms',
  tilt: -1, // in degrees
  gap: 10, // to the line of the books and to the edges, in pixels
  titleRoom: 70, // kept free for the year, in pixels
} as const

/** Moves. Speeds are shares done per second, the higher the faster. */
export const motion = {
  frame: 31, // milliseconds between two images: about 30 per second
  stillTime: 3, // moment shown when the system asks to reduce motion
  approach: 2.6, // camera toward the bookcase
  stepBack: 4, // the same, to see the whole bookcase and back
  climb: 2, // camera along the shelves, toward what the mouse or the keyboard points at
  edge: 0.3, // share of each half of the view, at the top and at the bottom, where the mouse moves the camera
  scroll: 1.1, // units per second, with the mouse at the very edge
  pull: 10, // book under the mouse
  settle: 2.2, // books sliding in
  carry: 14, // book held by the mouse or the keyboard
  shift: 9, // books that step aside
  shadeFrom: 0.5, // radians: a turning book has its shade back once it is closer than this
  grip: 6, // pixels: below, it is a click and not a move
  hesitation: 0.12, // seconds: ignores a mouse that only crosses
  patience: 0.9, // seconds: the same, for a mouse that has just moved the camera as far as it goes
} as const

/** Lamps for what moves: the room itself has its light painted on it. */
export const lamps = {
  background: '#0b0806',
  sky: '#ffdcb8',
  ground: '#3a2415',
  ambient: 0.35,
  keyDirection: [-0.1, 0.62, 0.78], // where the painted light seems to come from
  fill: { color: '#ffcf9f', power: 48, from: [-1.2, 6, 7.4], to: [0.2, 1.8, 0] },
  shelf: { color: '#ffc27d', power: 7.5 },
  fire: { color: '#ff7a2c', power: 3.2 },
} as const

/** Plain materials: color, roughness, metalness. */
export const plainMaterials: Readonly<Record<string, readonly [string, number, number]>> = {
  brass: ['#c39a52', 0.27, 1],
  iron: ['#1b1b1d', 0.5, 0.9],
  wax: ['#efe3c8', 0.42, 0],
  snow: ['#eaf0ff', 0.85, 0],
  paper: ['#dcc99f', 0.9, 0],
  berry: ['#8c0f0f', 0.22, 0],
  clothblue: ['#2a3a55', 0.8, 0],
  clothgreen: ['#33503e', 0.8, 0],
  clothred: ['#762020', 0.8, 0],
  clothsand: ['#b9904f', 0.8, 0],
  fir: ['#2c4a30', 0.65, 0],
}

/** Depth of the relief of a texture (1 when absent). */
export const relief: Readonly<Record<string, number>> = {
  plaster: 0.7, brick: 1.3, soot: 1.2, stone: 0.8, linen: 1.2, boucle: 1.4, rug: 1.5, bark: 1.4, beam: 1.2, trim: 0.8,
}
/** Lightness given to a texture. */
export const tint: Readonly<Record<string, number>> = { velvet: 2.1, boucle: 1.8, bark: 0.28, linen: 0.75 }
/** Roughness given to a texture: the lower, the shinier. */
export const roughness: Readonly<Record<string, number>> = {
  parquet: 0.62, walnut: 0.72, walnutdark: 0.9, beam: 0.85, Ottoman_01: 0.85,
}
export const velvet = { roughness: 0.95, sheen: '#7a1626', sheenRoughness: 0.45 } as const
/** The rug is the fabric of the year, in a wide weave: how much its colors
 * are lightened, and how many times its picture is repeated. */
export const rugs: Readonly<Record<Fabric, { tint: readonly [number, number, number]; repeat: number }>> = {
  wool: { tint: [6.5, 9.6, 10], repeat: 9.6 },
  velvet: { tint: [6, 6, 6], repeat: 4.8 },
}

/** Covers of the books: deep enough for gilded letters, or pale with dark ink. */
export const covers = [
  { color: '#5e1a1c', gilt: true },
  { color: '#1f3a2a', gilt: true },
  { color: '#1c2a42', gilt: true },
  { color: '#3f2238', gilt: true },
  { color: '#2f4f4a', gilt: true },
  { color: '#7c3b1e', gilt: true },
  { color: '#4a2f1c', gilt: true },
  { color: '#a8863f', gilt: false },
  { color: '#63313d', gilt: true },
  { color: '#7d8f74', gilt: false },
  { color: '#8395a5', gilt: false },
  { color: '#cbb98f', gilt: false },
  { color: '#26211f', gilt: true },
] as const

/** What a book is bound with: it changes its grain, its shine and its decor. */
export type Cloth = 'leather' | 'cloth' | 'paper'

export interface Cover {
  color: string
  gilt: boolean // gilded letters, or dark ink
  bound?: Cloth // chosen from the title when absent
  label?: string // color of the piece of leather under the title
}

/** Bindings of the forest room: old leathers with a label, cloths, papers. */
export const bindings: readonly Cover[] = [
  { color: '#7d5533', gilt: true, bound: 'leather' },
  { color: '#5e2327', gilt: true, bound: 'cloth' },
  { color: '#66301f', gilt: true, bound: 'leather', label: '#1d2a22' },
  { color: '#4e5a5e', gilt: true, bound: 'cloth' },
  { color: '#e2d9c6', gilt: false, bound: 'paper' },
  { color: '#3f2417', gilt: true, bound: 'leather', label: '#4a1512' },
  { color: '#35505a', gilt: true, bound: 'cloth' },
  { color: '#6e3c21', gilt: true, bound: 'leather' },
  { color: '#8d7c5d', gilt: true, bound: 'cloth' },
  { color: '#232b2c', gilt: true, bound: 'leather' },
  { color: '#775150', gilt: true, bound: 'cloth' },
  { color: '#5a2f1c', gilt: true, bound: 'leather', label: '#1c1512' },
  { color: '#3c4a35', gilt: true, bound: 'cloth' },
  { color: '#7d5533', gilt: true, bound: 'leather', label: '#4a1512' },
  { color: '#d3c4a3', gilt: false, bound: 'paper' },
  { color: '#55201c', gilt: true, bound: 'leather' },
  { color: '#2c3b4e', gilt: true, bound: 'cloth' },
  { color: '#6b2b22', gilt: true, bound: 'cloth' },
  { color: '#2f2a1c', gilt: true, bound: 'leather' },
  { color: '#8f6d46', gilt: true, bound: 'cloth' },
  { color: '#3d3044', gilt: true, bound: 'cloth' },
  { color: '#66301f', gilt: true, bound: 'leather' },
  { color: '#7c4a36', gilt: true, bound: 'cloth' },
]

/** Thinnest and thickest spines of each room. The shelves of the forest are
 * shorter: its books are thinner, for about 120 of them. */
export const bookWidths = {
  winter: { minWidth: 0.118, maxWidth: 0.23 },
  forest: { minWidth: 0.08, maxWidth: 0.16 },
} as const

/** Shape of the books, in units of the room. */
export const bookShape = {
  heights: [0.6, 0.64, 0.67, 0.71, 0.735],
  gap: 0.004,
  leanRoom: 0.2, // space the last book needs to lean
  lean: 0.13, // in radians
  shelfMargin: 0.085, // inside the sides of the bookcase
  pullOut: 0.16,
  facing: { back: 0.1, tilt: -0.1 }, // cover out: behind the line of the spines, leaning back
  coverLight: '#ffdcb4', // color of the light on a real cover
  coverPixels: 200, // width at which a real cover is laid out, before perspective
  pileShift: 0.02, // books of a pile are not exactly one above the other
  clearance: 0.8, // free height above a shelf
  shade: 0.9, // darkness between a book and the back of the bookcase
  carried: { out: 0.54, up: 0.05, tilt: -0.07 }, // while it is moved: in front of the shelves
} as const

/** Spine in the color of the edge of the real cover. */
export const coverEdge = {
  share: 0.012, // of the width of the cover, on the side of the spine
  samples: 64, // points of the edge its color is taken from, a power of two
  tone: 'brightness(0.72) saturate(1.2)', // deep enough for gilded letters
  darkest: '#2a211c', // a black cover does not make a black hole
  boards: '#33271f', // the sides of the book, whose color cannot be known
  pixels: 8, // width at which the color is laid out: there is no detail
} as const

/** Print of the spines. */
export const print = {
  gilding: '#f2cd7c',
  oldGilding: '#d9aa62', // rubbed by the hands
  ink: '#120b06',
  frame: { margin: 0.05, thick: 0.007, inner: 0.074, thin: 0.003 }, // on a front cover, shares of its height
  titleFont: '"DM Serif Display"',
  authorFont: '"Courier Prime"',
} as const

/** Snow behind the window: number, farthest, nearest, size, opacity. */
export const snow = {
  color: '#b9c8ea',
  layers: [
    [260, -2.4, -1.4, 0.022, 0.5],
    [170, -1.4, -0.75, 0.032, 0.7],
    [70, -0.75, -0.42, 0.05, 0.75],
  ],
  fall: [0.2, 0.42],
} as const

/** Flames of the hearth: x, z, width, height, difference, strength. */
export const flames = [
  [0, 0.17, 1.02, 0.95, 0, 1],
  [-0.17, 0.3, 0.56, 0.72, 5.3, 0.9],
  [0.2, 0.34, 0.5, 0.6, 9.1, 0.9],
  [0.02, 0.46, 0.62, 0.46, 13.7, 0.7],
] as const

export const sparks = { count: 22, size: 0.02, color: [3, 1.1, 0.25] } as const
export const fairyLights = { wire: '#2a1d10', color: [1, 0.42, 0.1], power: 2.6, size: 0.0155 } as const

/** Final image. shade: darkness of the edges, around the bookcase (0 to 1). */
export const finish = { bloom: 0.22, bloomRadius: 0.7, bloomFrom: 1, exposure: 1.05, shade: 0.75 } as const

/** Glare of the forest room: how far each blur spreads, in widths of the picture, and the size of its image. */
export const glare = [
  { spread: 0.0117, share: 0.25 },
  { spread: 0.05, share: 0.0625 },
  { spread: 0.158, share: 0.03125 },
] as const

/** Light of the books of the forest room, as measured in Blender. */
export const forestLight = { books: 0.4786, reflections: 12 } as const

/** Raised bands of the old leather spines, as shares of their height. */
export const ridges = {
  winter: [0.07, 0.17, 0.83, 0.93],
  forest: [0.1, 0.235, 0.765, 0.9],
} as const

/** Picture of the grain of each binding of the forest: leather, cloth or paper, how many times on 1 unit, and how strong. */
export const grains: Readonly<Record<Cloth, readonly [number, number, number]>> = {
  leather: [0, 1.1, 1],
  cloth: [1, 1.8, 0.8],
  paper: [2, 0.9, 0.7],
}

/** Shine of the bindings of the forest: roughness of each. */
export const bindingShine: Readonly<Record<Cloth, number>> = { leather: 0.42, cloth: 0.86, paper: 0.8 }

/** Camera of the forest room, close to the shelves. In metres. */
export const forestView = {
  across: 1.6, // what it sees of the shelves, at most
  up: 1.2,
  beside: 0.17, // what it can show past the bookcase
  under: 0.1,
  over: 0.2,
  whole: { halfWidth: 1.5, halfHeight: 0.82, middle: 1.68 }, // what it sees of the bookcase, at least, when a book is carried across the window
  sharpFrom: 0.2, // share of the way where the sharper pictures have taken the place of the first one
  furnitureFades: [0.55, 0.9], // the camera goes between the seats
  edgesFade: [0.02, 0.14], // the fringes around the seats are flat: they do not last once the camera moves
} as const
