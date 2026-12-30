// Fabric chosen for the background. It stays in this browser
// (localStorage), outside the database and the backup.
import { DEFAULT_FABRIC, isFabric, type Fabric } from '../domain/fabric'

/** Name of the localStorage entry. */
export const FABRIC_ENTRY = 'booknooked.fabric'

/** The part of the browser's storage used here (replaced in tests). */
export type FabricStorage = Pick<Storage, 'getItem' | 'setItem'>

/**
 * Reads the chosen fabric.
 * In: the storage (the browser's by default). Out: the fabric; the green
 * wool when nothing was chosen, when the choice is unknown or when the
 * browser blocks its storage. Effects: none (reads localStorage).
 */
export function loadFabric(storage?: FabricStorage): Fabric {
  try {
    const saved = (storage ?? localStorage).getItem(FABRIC_ENTRY)
    return saved !== null && isFabric(saved) ? saved : DEFAULT_FABRIC
  } catch {
    return DEFAULT_FABRIC
  }
}

/**
 * Saves the chosen fabric.
 * In: the fabric and the storage (the browser's by default). Out: nothing.
 * Effects: writes localStorage; if the browser refuses, the choice only
 * lasts as long as the window.
 */
export function saveFabric(fabric: Fabric, storage?: FabricStorage): void {
  try {
    ;(storage ?? localStorage).setItem(FABRIC_ENTRY, fabric)
  } catch (error) {
    console.error('Could not save the fabric', error)
  }
}
