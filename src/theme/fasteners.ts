// Drawings of what holds a paper on the page of the notebook. Each one is a
// small SVG picture, used as a CSS background. The light always comes from
// the top left; the materials stay matte.

/** A drawing and where it goes. Sizes in pixels. */
export interface FastenerDrawing {
  image: string // CSS `background-image`
  width: number
  height: number
  top: number // from the top edge of the paper; negative = above it
}

/** Colors of the materials. */
export interface FastenerColors {
  ribbon: string
  thread: string // stitches of the ribbon
  pin: string
  wax: string
  clip: string // painted body of the binder clip
}

/** Shades of steel, from light to dark. */
const steel = { light: '#eceae4', main: '#b4b2ab', dark: '#7d7b75', edge: '#55534e' } as const

const shade = '#000'
const glow = '#fff'

/**
 * Turns a drawing into a CSS image.
 * In: its size and the content of the SVG. Out: the value of a CSS
 * `background-image`. Effects: none.
 */
function picture(width: number, height: number, content: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">${content}</svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}

/**
 * Writes the soft shadow used by a drawing, as an SVG filter.
 * In: how far it falls, how blurred and how dark it is. Out: the filter,
 * named `s`. Effects: none.
 */
function shadow(offset: number, blur: number, opacity: number): string {
  return `<filter id="s" x="-40%" y="-40%" width="180%" height="200%"><feDropShadow dx="${offset * 0.6}" dy="${offset}" stdDeviation="${blur}" flood-color="${shade}" flood-opacity="${opacity}"/></filter>`
}

/** A strip of ribbed ribbon, stitched along its edges, whose notched ends are folded back under it. */
function ribbon({ ribbon: color, thread }: FastenerColors): string {
  const tail = (d: string) => `<path d="${d}" fill="${color}"/><path d="${d}" fill="${shade}" opacity=".28"/><path d="${d}" fill="url(#r)"/>`
  return picture(
    96,
    30,
    `<defs>${shadow(1.5, 1.2, 0.32)}
    <pattern id="r" width="2" height="4" patternUnits="userSpaceOnUse"><path d="M.5 0V4" stroke="${shade}" stroke-opacity=".2" stroke-width=".7"/><path d="M1.5 0V4" stroke="${glow}" stroke-opacity=".1" stroke-width=".6"/></pattern>
    <linearGradient id="w"><stop offset="0" stop-color="${shade}" stop-opacity=".34"/><stop offset=".1" stop-color="${glow}" stop-opacity=".12"/><stop offset=".3" stop-color="${shade}" stop-opacity=".1"/><stop offset=".52" stop-color="${glow}" stop-opacity=".16"/><stop offset=".75" stop-color="${shade}" stop-opacity=".08"/><stop offset=".9" stop-color="${glow}" stop-opacity=".1"/><stop offset="1" stop-color="${shade}" stop-opacity=".36"/></linearGradient></defs>
    <g filter="url(#s)">${tail('M22 9L3 9.5L8.5 17L3 25L22 24.5Z')}${tail('M74 9L93 8.5L87.5 16.5L93 24.5L74 24.5Z')}
    <path d="M14 20.5L22 24.5V20.5ZM82 20.5L74 24.5V20.5Z" fill="${shade}" opacity=".5"/></g>
    <g filter="url(#s)"><path id="b" d="M14 4.5Q48 2.8 82 4.5V20.5Q48 19 14 20.5Z" fill="${color}"/></g>
    <path d="M14 4.5Q48 2.8 82 4.5V20.5Q48 19 14 20.5Z" fill="url(#r)"/><path d="M14 4.5Q48 2.8 82 4.5V20.5Q48 19 14 20.5Z" fill="url(#w)"/>
    <path d="M15 6.6Q48 4.9 81 6.6M15 18.4Q48 16.9 81 18.4" fill="none" stroke="${thread}" stroke-opacity=".75" stroke-width=".9" stroke-dasharray="2.6 1.6"/>`,
  )
}

/** A push pin leaning to the right, its point in the paper. */
function pin({ pin: color }: FastenerColors): string {
  return picture(
    34,
    36,
    `<defs><filter id="f"><feGaussianBlur stdDeviation="1.3"/></filter>
    <linearGradient id="v"><stop offset="0" stop-color="${glow}" stop-opacity=".3"/><stop offset=".3" stop-color="${glow}" stop-opacity=".12"/><stop offset=".6" stop-color="${shade}" stop-opacity=".08"/><stop offset="1" stop-color="${shade}" stop-opacity=".48"/></linearGradient>
    <radialGradient id="t" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="${glow}" stop-opacity=".42"/><stop offset=".45" stop-color="${glow}" stop-opacity=".06"/><stop offset="1" stop-color="${shade}" stop-opacity=".25"/></radialGradient></defs>
    <path d="M11 31L25 24L31 27L27 31Z" fill="${shade}" opacity=".38" filter="url(#f)"/>
    <g transform="rotate(24 11 31)"><path d="M11 22V31" stroke="${steel.edge}" stroke-width="1.5" stroke-linecap="round"/><path d="M10.7 22V30" stroke="${steel.light}" stroke-width=".6"/>
    <g fill="${color}"><ellipse cx="11" cy="20.6" rx="8" ry="3"/><path d="M3 19.4V20.6H19V19.4Z"/><path id="k" d="M6.8 8L7.8 17.5Q5 18 3 19.4Q7 22.4 11 22.4T19 19.4Q17 18 14.2 17.5L15.2 8Z"/></g>
    <path d="M6.8 8L7.8 17.5Q5 18 3 19.4V20.6Q7 23.6 11 23.6T19 20.6V19.4Q17 18 14.2 17.5L15.2 8Z" fill="url(#v)"/>
    <path d="M7.8 17.5Q11 19 14.2 17.5" fill="none" stroke="${shade}" stroke-opacity=".3" stroke-width=".8"/>
    <path d="M4 5.6V7.4Q7 10.4 11 10.4T18 7.4V5.6Z" fill="${color}"/><path d="M4 5.6V7.4Q7 10.4 11 10.4T18 7.4V5.6Z" fill="url(#v)"/>
    <ellipse cx="11" cy="5.6" rx="7" ry="2.9" fill="${color}"/><ellipse cx="11" cy="5.6" rx="7" ry="2.9" fill="url(#t)"/></g>`,
  )
}

/** A steel paper clip slid on the edge: its outer loop is in front, the rest behind the paper. */
function clip(): string {
  const wire = 'M5 13V32.5A5 5 0 0 0 15 32.5V8A3.6 3.6 0 0 0 7.8 8V28A1.9 1.9 0 0 0 11.6 28V13'
  return picture(
    20,
    42,
    `<defs>${shadow(1.4, 0.7, 0.4)}</defs>
    <g fill="none" stroke-linecap="round"><path d="${wire}" stroke="${steel.edge}" stroke-width="1.9" filter="url(#s)"/><path d="${wire}" stroke="${steel.main}" stroke-width="1.4"/><path d="${wire}" stroke="${steel.light}" stroke-width=".55" transform="translate(-.3 -.2)"/></g>`,
  )
}

/** A binder clip pinching the edge, its steel handle up. */
function binder({ clip: color }: FastenerColors): string {
  const handle = 'M14 21L17.5 7.5Q18 3 22 3H26Q30 3 30.5 7.5L34 21'
  return picture(
    48,
    42,
    `<defs>${shadow(2, 1.3, 0.38)}
    <linearGradient id="v" x2="0" y2="1"><stop offset="0" stop-color="${glow}" stop-opacity=".34"/><stop offset=".22" stop-color="${glow}" stop-opacity=".1"/><stop offset=".6" stop-color="${shade}" stop-opacity="0"/><stop offset="1" stop-color="${shade}" stop-opacity=".4"/></linearGradient></defs>
    <g fill="none" stroke-linejoin="round" stroke-linecap="round" filter="url(#s)"><path d="${handle}" stroke="${steel.edge}" stroke-width="2.6"/><path d="${handle}" stroke="${steel.main}" stroke-width="1.9"/><path d="${handle}" stroke="${steel.light}" stroke-width=".7" transform="translate(-.4 -.3)"/></g>
    <g filter="url(#s)"><path d="M9 19.5Q9 18 10.5 18H37.5Q39 18 39 19.5L43 34Q43.3 35.5 42 35.5H6Q4.7 35.5 5 34Z" fill="${color}"/></g>
    <path d="M9 19.5Q9 18 10.5 18H37.5Q39 18 39 19.5L43 34Q43.3 35.5 42 35.5H6Q4.7 35.5 5 34Z" fill="url(#v)"/>
    <path d="M6 33.4H42" stroke="${glow}" stroke-opacity=".2" stroke-width=".8"/>
    <g fill="${steel.main}" stroke="${steel.edge}" stroke-width=".5"><rect x="11.5" y="17" width="5" height="5" rx="2"/><rect x="31.5" y="17" width="5" height="5" rx="2"/></g>`,
  )
}

/** A wax seal, stamped with an open book. */
function seal({ wax: color }: FastenerColors): string {
  const blob =
    'M21 3.2C25.5 2 29.4 4.6 32.4 6.4C36 8.4 38.6 11.6 38.4 15.8C38.3 19 40 21.4 38.8 25C37.6 29 35.6 30.4 33 33.4C30 36.8 26.2 38.4 22 38C17.8 39.4 13.4 37.4 10 34.6C6.4 32 4.6 29 4 25C2.4 21.4 3.4 17.6 5 14C6.2 10 8.6 7.4 12.2 5.8C15 4 17.8 3 21 3.2Z'
  const book =
    'M21 16.2C18.6 14.2 15.4 14 12.6 14.6V26C15.4 25.4 18.6 25.8 21 27.6C23.4 25.8 26.6 25.4 29.4 26V14.6C26.6 14 23.4 14.2 21 16.2ZM21 16.2V27.6'
  return picture(
    42,
    43,
    `<defs>${shadow(1.8, 1.2, 0.42)}
    <radialGradient id="v" cx=".32" cy=".26" r=".85"><stop offset="0" stop-color="${glow}" stop-opacity=".3"/><stop offset=".5" stop-color="${glow}" stop-opacity=".02"/><stop offset="1" stop-color="${shade}" stop-opacity=".38"/></radialGradient>
    <linearGradient id="d" x2="1" y2="1"><stop offset="0" stop-color="${shade}" stop-opacity=".42"/><stop offset=".5" stop-color="${shade}" stop-opacity=".12"/><stop offset="1" stop-color="${glow}" stop-opacity=".16"/></linearGradient></defs>
    <path d="${blob}" fill="${color}" filter="url(#s)"/><path d="${blob}" fill="url(#v)"/>
    <circle cx="21" cy="20.6" r="13" fill="url(#d)"/><circle cx="21" cy="20.6" r="13" fill="none" stroke="${shade}" stroke-opacity=".35" stroke-width=".9"/><path d="M11.4 30.4A13.8 13.8 0 0 0 34.6 24" fill="none" stroke="${glow}" stroke-opacity=".32" stroke-width="1"/>
    <g fill="none" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"><path d="${book}" stroke="${shade}" stroke-opacity=".5" transform="translate(.7 .8)"/><path d="${book}" stroke="${glow}" stroke-opacity=".42"/></g>`,
  )
}

/** A staple: a flat steel wire whose ends go into the paper. */
function staple(): string {
  return picture(
    34,
    12,
    `<defs>${shadow(1.3, 0.6, 0.5)}<linearGradient id="v" x2="0" y2="1"><stop offset="0" stop-color="${steel.light}"/><stop offset=".55" stop-color="${steel.main}"/><stop offset="1" stop-color="${steel.dark}"/></linearGradient></defs>
    <ellipse cx="5" cy="6.6" rx="2.6" ry="1.9" fill="${shade}" opacity=".28"/><ellipse cx="29" cy="6.6" rx="2.6" ry="1.9" fill="${shade}" opacity=".28"/>
    <path d="M4 6.8Q4 4 6.4 4H27.6Q30 4 30 6.8L28.6 6.4H5.4Z" fill="url(#v)" stroke="${steel.edge}" stroke-width=".4" filter="url(#s)"/>`,
  )
}

/**
 * Draws every fastener but the tape, which is plain CSS.
 * In: the colors of the materials. Out: the drawings, by fastener.
 * Effects: none.
 */
export function drawFasteners(colors: FastenerColors) {
  return {
    ribbon: { image: ribbon(colors), width: 96, height: 30, top: -14 },
    pin: { image: pin(colors), width: 34, height: 36, top: -22 },
    clip: { image: clip(), width: 20, height: 42, top: -9 },
    binder: { image: binder(colors), width: 48, height: 42, top: -28 },
    seal: { image: seal(colors), width: 42, height: 43, top: -21 },
    staple: { image: staple(), width: 34, height: 12, top: 4 },
  } as const satisfies Record<string, FastenerDrawing>
}
