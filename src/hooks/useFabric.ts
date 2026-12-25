import { useSyncExternalStore } from 'react'
import type { Fabric } from '../domain/fabric'
import { loadFabric, saveFabric } from '../services/fabric'

/** The fabric shown, read once from the browser. */
let shown: Fabric | null = null
const listeners = new Set<() => void>()

/** In: a function. Out: a function that forgets it. Effects: calls it at
 * every change of fabric. */
function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** In: nothing. Out: the fabric shown. Effects: reads localStorage once. */
function current(): Fabric {
  shown ??= loadFabric()
  return shown
}

/** In: the new fabric. Out: nothing. Effects: writes localStorage; every
 * component that uses the fabric is drawn again. */
function choose(fabric: Fabric): void {
  shown = fabric
  saveFabric(fabric)
  listeners.forEach((listener) => listener())
}

// useFabric
// Inputs: none.
// Output: the fabric behind the pages, and a function that changes it.
// Effects: localStorage (read once, written by each change).
export function useFabric(): [Fabric, (fabric: Fabric) => void] {
  return [useSyncExternalStore(subscribe, current), choose]
}
