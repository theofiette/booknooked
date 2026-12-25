// Keeps the 3D room for a while after the home page is left, so that coming
// back from a book is immediate; then frees the graphics card.
import { createRoom, type Room } from './room'

const KEEP = 2 * 60 * 1000 // in milliseconds

let kept: Promise<Room> | null = null
let timer = 0
let report: (percent: number) => void = () => undefined // the page may change while files load

/**
 * Gives the room, and builds it if it is not there or if the graphics card
 * gave it up while no page showed it.
 * In: onProgress, called with a percentage if files are loaded. Out: the
 * room. Effects: see createRoom. Rejects when it cannot be built; the next
 * call tries again.
 */
export function takeRoom(onProgress: (percent: number) => void): Promise<Room> {
  window.clearTimeout(timer)
  report = onProgress
  if (!kept) {
    kept = build()
  }
  const taken = kept
  return taken.then((room) => {
    if (!room.isLost()) {
      return room
    }
    if (kept === taken) {
      kept = null
      room.dispose()
    }
    return takeRoom(onProgress)
  })
}

/**
 * Starts to build the room.
 * In: nothing. Out: the room. Effects: see createRoom; forgets it if it
 * cannot be built.
 */
function build(): Promise<Room> {
  const building = createRoom((percent) => report(percent))
  building.catch(() => {
    if (kept === building) {
      kept = null
    }
  })
  return building
}

/**
 * Says that the room is no longer shown.
 * In: true to free it now, because it is broken. Out: nothing. Effects:
 * frees the room, after two minutes unless it is taken again.
 */
export function leaveRoom(now = false): void {
  window.clearTimeout(timer)
  const free = () => {
    const room = kept
    kept = null
    room?.then((r) => r.dispose()).catch(() => undefined)
  }
  if (now) {
    free()
  } else {
    timer = window.setTimeout(free, KEEP)
  }
}
