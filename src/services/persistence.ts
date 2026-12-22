/** The part of navigator.storage used here (replaced in tests). */
export type PersistenceManager = Pick<StorageManager, 'persisted' | 'persist'>

/**
 * Asks the browser to never clear the app's data by itself (for example
 * when the disk is nearly full).
 * In: the browser's storage manager, undefined where it does not exist.
 * Out: true if the data is protected. Effects: asks the browser, unless
 * it already agreed; some browsers show a question to the user.
 */
export async function requestPersistentStorage(
  manager: PersistenceManager | undefined,
): Promise<boolean> {
  if (!manager) {
    return false
  }
  return (await manager.persisted()) || (await manager.persist())
}
