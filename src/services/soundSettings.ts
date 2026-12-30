// Sound on or off, and its volume. They stay in this browser
// (localStorage), outside the database and the backup.
import { DEFAULT_SOUND, readSoundSettings, type SoundSettings } from '../domain/sound'

/** Name of the localStorage entry. */
export const SOUND_ENTRY = 'booknooked.sound'

/** The part of the browser's storage used here (replaced in tests). */
export type SoundStorage = Pick<Storage, 'getItem' | 'setItem'>

/**
 * Reads the sound settings.
 * In: the storage (the browser's by default). Out: the settings; the
 * starting ones when nothing was chosen or can be read. Effects: none (reads
 * localStorage).
 */
export function loadSoundSettings(storage?: SoundStorage): SoundSettings {
  try {
    return readSoundSettings(JSON.parse((storage ?? localStorage).getItem(SOUND_ENTRY) ?? 'null'))
  } catch {
    return DEFAULT_SOUND
  }
}

/**
 * Saves the sound settings.
 * In: the settings and the storage (the browser's by default). Out: nothing.
 * Effects: writes localStorage; if the browser refuses, the choice only
 * lasts as long as the window.
 */
export function saveSoundSettings(settings: SoundSettings, storage?: SoundStorage): void {
  try {
    ;(storage ?? localStorage).setItem(SOUND_ENTRY, JSON.stringify(settings))
  } catch (error) {
    console.error('Could not save the sound settings', error)
  }
}
