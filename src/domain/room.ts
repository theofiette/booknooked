// Rooms of the home page. The years go through several rooms: the books of
// 2026 are in a room on a winter night, those of 2027 around a round window
// open on a forest.

export type RoomName = 'winter' | 'forest'

/** The first year of each room, in order of time. */
const FIRST_YEARS: readonly { year: number; room: RoomName }[] = [
  { year: 2026, room: 'winter' },
  { year: 2027, room: 'forest' },
]

/**
 * Gives the room of a year.
 * In: a year. Out: its room; a later year keeps the last room known, an
 * earlier one has the first. Effects: none.
 */
export function roomOfYear(year: number): RoomName {
  return FIRST_YEARS.findLast((r) => r.year <= year)?.room ?? 'winter'
}
