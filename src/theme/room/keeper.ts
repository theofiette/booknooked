// Keeps the 3D rooms for a while after they are left, so that coming back
// from a book or from another year is immediate; then frees the graphics card.
import type { RoomName } from '../../domain/room'
import { createRoom, type Room } from './room'

const KEEP = 2 * 60 * 1000 // in milliseconds

/** A room, or the one being built. */
interface Kept {
  room: Promise<Room>
  timer: number // frees it, once it is left
  report: (percent: number) => void // the page may change while files load
}

const rooms = new Map<RoomName, Kept>()

/**
 * Gives a room, and builds it if it is not there or if the graphics card
 * gave it up while no page showed it.
 * In: its name; onProgress, called with a percentage if files are loaded.
 * Out: the room. Effects: see createRoom. Rejects when it cannot be built;
 * the next call tries again.
 */
export async function takeRoom(name: RoomName, onProgress: (percent: number) => void): Promise<Room> {
  const kept = rooms.get(name) ?? build(name)
  window.clearTimeout(kept.timer)
  kept.report = onProgress
  const room = await kept.room
  if (!room.isLost()) {
    return room
  }
  if (rooms.get(name) === kept) {
    rooms.delete(name)
    room.dispose()
  }
  return takeRoom(name, onProgress)
}

/**
 * Starts to build a room.
 * In: its name. Out: what is kept of it. Effects: see createRoom; forgets it
 * if it cannot be built.
 */
function build(name: RoomName): Kept {
  const kept: Kept = {
    room: createRoom(name, (percent) => kept.report(percent)),
    timer: 0,
    report: () => undefined,
  }
  rooms.set(name, kept)
  kept.room.catch(() => {
    if (rooms.get(name) === kept) {
      rooms.delete(name)
    }
  })
  return kept
}

/**
 * Says that a room is no longer shown.
 * In: its name, and true to free it now, because it is broken. Out: nothing.
 * Effects: frees the room, after two minutes unless it is taken again.
 */
export function leaveRoom(name: RoomName, now = false): void {
  const kept = rooms.get(name)
  if (!kept) {
    return
  }
  window.clearTimeout(kept.timer)
  const free = () => {
    if (rooms.get(name) === kept) {
      rooms.delete(name)
    }
    kept.room.then((room) => room.dispose()).catch(() => undefined)
  }
  if (now) {
    free()
  } else {
    kept.timer = window.setTimeout(free, KEEP)
  }
}
