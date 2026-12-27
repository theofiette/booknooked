import { useEffect, useRef, useSyncExternalStore } from 'react'
import { useLocation, useNavigationType } from 'react-router'
import { isBookPage } from '../app/routes'
import { soundLevel, type Gesture, type SoundSettings } from '../domain/sound'
import { createSoundPlayer } from '../services/sound'
import { loadSoundSettings, saveSoundSettings } from '../services/soundSettings'

/** The one player of the app. It creates nothing before the first click. */
const player = createSoundPlayer()

/** What the components see. audible: false before the first click, even
 * when the sound is on. */
interface SoundState extends SoundSettings {
  audible: boolean
}

let state: SoundState | null = null
const listeners = new Set<() => void>()

/** In: a function. Out: a function that forgets it. Effects: calls it at
 * every change. */
function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** In: settings. Out: nothing. Effects: every component that uses the sound
 * is drawn again if something changed. */
function show({ on, volume }: SoundSettings): void {
  const audible = on && volume > 0 && player.unlocked()
  if (!state || state.on !== on || state.volume !== volume || state.audible !== audible) {
    state = { on, volume, audible }
    listeners.forEach((listener) => listener())
  }
}

/** In: nothing. Out: the sound as it is now. Effects: the first time, reads
 * localStorage and gives its strength to the player. */
function current(): SoundState {
  if (!state) {
    const settings = loadSoundSettings()
    player.setLevel(soundLevel(settings))
    state = { ...settings, audible: false }
  }
  return state
}

/** In: what changes. Out: nothing. Effects: writes localStorage; changes
 * what is heard at once. */
function change(part: Partial<SoundSettings>): void {
  const { on, volume } = { ...current(), ...part }
  saveSoundSettings({ on, volume })
  player.setLevel(soundLevel({ on, volume }))
  show({ on, volume })
}

// useSound
// Inputs: none.
// Output: whether the sound is on, its volume (0 to 100), whether it can be
// heard yet, and a function that changes the settings.
// Effects: localStorage (read once, written by each change); sound.
export function useSound(): [SoundState, (part: Partial<SoundSettings>) => void] {
  return [useSyncExternalStore(subscribe, current), change]
}

/**
 * Plays the short sound of a gesture.
 * In: the gesture, and the seconds to wait before (0 by default). Out:
 * nothing. Effects: sound, unless it is off or no click has allowed it yet.
 */
export function playGesture(gesture: Gesture, after = 0): void {
  player.playGesture(gesture, after)
}

// useSoundPermission
// Inputs: none. Used once, by the layout.
// Output: none.
// Effects: allows the sounds at the first click or key anywhere in the app,
// as browsers ask, and pauses them while the window is hidden.
export function useSoundPermission(): void {
  useEffect(() => {
    const allow = () => {
      const settings = current()
      player.unlock()
      show(settings)
    }
    const follow = () => player.setHidden(document.hidden)
    // pointerup comes before the click, so that the first click is heard too.
    window.addEventListener('pointerup', allow)
    window.addEventListener('click', allow)
    window.addEventListener('keydown', allow)
    document.addEventListener('visibilitychange', follow)
    return () => {
      window.removeEventListener('pointerup', allow)
      window.removeEventListener('click', allow)
      window.removeEventListener('keydown', allow)
      document.removeEventListener('visibilitychange', follow)
    }
  }, [])
}

// useOpeningSound
// Inputs: none. Used once, by the layout.
// Output: none.
// Effects: sound; a page is turned when the page of a book opens, from
// anywhere in the app, but not when the browser goes back to it or when the
// app starts there.
export function useOpeningSound(): void {
  const { pathname } = useLocation()
  const way = useNavigationType()
  const last = useRef(pathname)
  useEffect(() => {
    if (pathname !== last.current) {
      last.current = pathname
      if (isBookPage(pathname) && way !== 'POP') {
        playGesture('openBook')
      }
    }
  }, [pathname, way])
}

// useTabSound
// Inputs: none.
// Output: a function to call with the address of a tab of the menu when it is
// clicked.
// Effects: sound, unless the tab is the one already shown.
export function useTabSound(): (path: string) => void {
  const { pathname, search } = useLocation()
  return (path) => {
    if (path !== pathname + search) {
      playGesture('changeTab')
    }
  }
}

// useFinishSound
// Inputs: stamped, true once the « LU » stamp is put down before the user's
// eyes; lands, the seconds its movement takes to reach the paper.
// Output: none.
// Effects: sound of success, when the stamp reaches the paper: at once if the
// system asks to reduce motion.
export function useFinishSound(stamped: boolean, lands: number): void {
  useEffect(() => {
    if (stamped) {
      const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      playGesture('finishBook', still ? 0 : lands)
    }
  }, [stamped, lands])
}
