// Draws the engraved border of the whimsical look: a scroll of leaves and
// flowers, in the spirit of the frames of old books. Original drawing.
// Writes src/theme/whimsical/ornaments/{frise,frise-cote,coin}.svg
// Run: node tools/engrave.mjs
import { writeFileSync } from 'node:fs'

const INK = '#6d5226'
const FILL = '#fbf4df'
const PETAL = '#ecc9bd'
const HEART = '#d9b55c'
const LINE = 1.35

const PERIOD = 200 // length of the pattern, which repeats without a seam
const HEIGHT = 116 // of the band, the leaves going past the middle included

const n = (value) => value.toFixed(1)

/** A curled acanthus leaf. In: its foot, angle, length, side. Out: SVG. */
function leaf(x, y, angle, size, flipped) {
  const outline = [
    [0, 0], [0.1, 0.2], [0.02, 0.34], [0.2, 0.36], [0.18, 0.55], [0.36, 0.46],
    [0.42, 0.62], [0.56, 0.42], [0.68, 0.48], [0.76, 0.26], [1, 0.06],
  ]
  const bend = (t) => 0.22 * Math.sin(t * 2.2) * (flipped ? -1 : 1)
  const at = (t, w) => [t * size, (w + bend(t)) * size]
  const points = [
    ...outline.map(([t, w]) => at(t, w * 0.62)),
    ...outline.map(([t, w]) => at(t, -w * 0.62)).reverse(),
  ]
  let edge = `M${n(points[0][0])} ${n(points[0][1])}`
  for (let i = 1; i < points.length; i += 2) {
    const control = points[i]
    const end = points[(i + 1) % points.length]
    edge += `Q${n(control[0])} ${n(control[1])} ${n(end[0])} ${n(end[1])}`
  }
  let rib = 'M0 0'
  for (let t = 0.1; t <= 0.92; t += 0.1) {
    rib += `L${at(t, 0).map(n).join(' ')}`
  }
  let veins = ''
  for (const [t, w] of [[0.12, 0.3], [0.28, 0.46], [0.46, 0.42], [0.64, 0.32]]) {
    for (const side of [1, -1]) {
      veins += `M${at(t, 0).map(n).join(' ')}L${at(t + 0.1, w * 0.5 * side).map(n).join(' ')}`
    }
  }
  return `<g transform="translate(${n(x)} ${n(y)}) rotate(${n((angle * 180) / Math.PI)})"><path d="${edge}Z" fill="${FILL}" stroke="${INK}" stroke-width="${LINE}" stroke-linejoin="round"/><path d="${rib}" fill="none" stroke="${INK}" stroke-width="${LINE}"/><path d="${veins}" fill="none" stroke="${INK}" stroke-width="${LINE * 0.6}"/></g>`
}

/** An open flower. In: its center, radius, number of petals. Out: SVG. */
function flower(x, y, r, petals) {
  let drawing = ''
  for (let i = 0; i < petals; i += 1) {
    drawing += `<g transform="translate(${n(x)} ${n(y)}) rotate(${n((i * 360) / petals)})"><path d="M0 0C${n(-r * 0.75)} ${n(-r * 0.35)} ${n(-r * 0.6)} ${n(-r * 1.05)} 0 ${n(-r * 0.86)}C${n(r * 0.6)} ${n(-r * 1.05)} ${n(r * 0.75)} ${n(-r * 0.35)} 0 0Z" fill="${PETAL}" stroke="${INK}" stroke-width="${LINE}"/><path d="M0 ${n(-r * 0.3)}V${n(-r * 0.68)}M${n(-r * 0.13)} ${n(-r * 0.3)}L${n(-r * 0.24)} ${n(-r * 0.6)}M${n(r * 0.13)} ${n(-r * 0.3)}L${n(r * 0.24)} ${n(-r * 0.6)}" stroke="${INK}" stroke-width="${LINE * 0.6}"/></g>`
  }
  return `${drawing}<circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 0.26)}" fill="${HEART}" stroke="${INK}" stroke-width="${LINE}"/>`
}

/** A stem: a pale line between two ink lines. */
function stem(path, width) {
  return `<path d="${path}" fill="none" stroke="${INK}" stroke-width="${width + LINE}"/><path d="${path}" fill="none" stroke="${FILL}" stroke-width="${width - LINE}"/>`
}

/** One period of the scroll, 200 × 100, seamless from left to right. */
function scroll() {
  let stems = ''
  let leaves = ''
  let flowers = ''
  const wave = (x) => 50 - 30 * Math.sin((2 * Math.PI * x) / PERIOD)
  let main = `M-10 ${n(wave(-10))}`
  for (let x = -5; x <= PERIOD + 10; x += 5) {
    main += `L${x} ${n(wave(x))}`
  }
  stems += stem(main, 4.6)
  // One curl in each half wave, and one more on each side for the seam.
  for (const k of [-1, 0, 1, 2]) {
    const side = k % 2 ? -1 : 1
    const center = [((k + 0.5) * PERIOD) / 2, 50 + side * 9]
    const startX = (k * PERIOD) / 2 + 3
    const startY = wave(startX)
    const radius = Math.hypot(startX - center[0], startY - center[1])
    const angle = Math.atan2(startY - center[1], startX - center[0])
    const curl = []
    for (let i = 0; i <= 60; i += 1) {
      const u = i / 60
      const r = radius * (1 - u) ** 0.8 * 0.92 + radius * 0.08 * (1 - u) + 7 * u
      const a = angle - side * u * 1.42 * 2 * Math.PI
      curl.push([center[0] + r * Math.cos(a) * (1 - 0.12 * (1 - u)), center[1] + r * Math.sin(a) * 0.9])
    }
    stems += stem(`M${curl.map((p) => p.map(n).join(' ')).join('L')}`, 3.4)
    for (const [i, size, out] of [[4, 26, 1], [10, 30, 1], [17, 29, 1], [24, 25, 1], [31, 18, -1], [13, 19, -1], [21, 17, -1]]) {
      const [here, next] = [curl[i], curl[i + 1]]
      const along = Math.atan2(next[1] - here[1], next[0] - here[0])
      leaves += leaf(here[0], here[1], along + side * out * 0.75, size, side * out < 0)
    }
    flowers += flower(center[0], center[1] + side, 14, k % 2 ? 6 : 5)
    for (const [dx, size] of [[-27, 24], [-6, 25], [17, 24]]) {
      const x = center[0] + dx
      leaves += leaf(x, wave(x), Math.atan2(wave(x + 1) - wave(x), 1) - side * 0.7, size, side > 0)
    }
  }
  return leaves + stems + flowers
}

const svg = (width, height, box, content) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${box}" preserveAspectRatio="none">${content}</svg>\n`

const band = scroll()
const corner =
  [45, 135, 225, 315].map((a) => leaf(50, 50, (a * Math.PI) / 180, 52, false)).join('') +
  flower(50, 50, 30, 8) +
  flower(50, 50, 17, 5)

const out = new URL('../src/theme/whimsical/ornaments/', import.meta.url)
writeFileSync(new URL('frise.svg', out), svg(PERIOD, HEIGHT, `0 -8 ${PERIOD} ${HEIGHT}`, band))
writeFileSync(
  new URL('frise-cote.svg', out),
  svg(HEIGHT, PERIOD, `-8 0 ${HEIGHT} ${PERIOD}`, `<g transform="translate(100 0) rotate(90)">${band}</g>`),
)
writeFileSync(new URL('coin.svg', out), svg(100, 100, '0 0 100 100', corner))
