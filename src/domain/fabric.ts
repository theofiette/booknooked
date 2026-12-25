// Fabrics of the app. Each year has its own: it is the rug of the 3D room
// that year, and a click on the rug puts it behind all the pages.

export type Fabric = 'wool' | 'velvet'

/** The first year of each fabric, in order of time. */
const FIRST_YEARS: readonly { year: number; fabric: Fabric }[] = [
  { year: 2026, fabric: 'wool' },
  { year: 2027, fabric: 'velvet' },
]

/** The fabric behind the pages until another one is chosen. */
export const DEFAULT_FABRIC: Fabric = 'wool'

/**
 * Gives the fabric of a year.
 * In: a year. Out: its fabric; a later year keeps the last fabric known, an
 * earlier one has the first. Effects: none.
 */
export function fabricOfYear(year: number): Fabric {
  return FIRST_YEARS.findLast((f) => f.year <= year)?.fabric ?? DEFAULT_FABRIC
}

/**
 * Tells whether a text is the name of a fabric.
 * In: any text. Out: true if it is. Effects: none.
 */
export function isFabric(text: string): text is Fabric {
  return FIRST_YEARS.some((f) => f.fabric === text)
}
