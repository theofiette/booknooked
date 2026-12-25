// The only module that plays sounds, with the Web Audio API: a graph of
// small nodes (source → volume → speakers) that the browser mixes on its own
// thread, so a loop has no gap. Browsers keep it silent until a click or a
// key: nothing is even created before.
import { drawOther, FIRE_LOOP, nextVisit, visits, type Gesture } from '../domain/sound'
import fire from '../sounds/feu.mp3?url'
import closeFire from '../sounds/feu-proche.mp3?url'
import mutedFire from '../sounds/feu-sourd.mp3?url'
import livelyFire from '../sounds/feu-vif.mp3?url'
import put1 from '../sounds/livre-poser-1.mp3?url'
import put2 from '../sounds/livre-poser-2.mp3?url'
import put3 from '../sounds/livre-poser-3.mp3?url'
import put4 from '../sounds/livre-poser-4.mp3?url'
import take1 from '../sounds/livre-prendre-1.mp3?url'
import take2 from '../sounds/livre-prendre-2.mp3?url'
import take3 from '../sounds/livre-prendre-3.mp3?url'
import turn1 from '../sounds/livre-tourner-1.mp3?url'
import turn2 from '../sounds/livre-tourner-2.mp3?url'
import turn3 from '../sounds/livre-tourner-3.mp3?url'
import page1 from '../sounds/page-1.mp3?url'
import page2 from '../sounds/page-2.mp3?url'
import page3 from '../sounds/page-3.mp3?url'
import pen1 from '../sounds/stylo-1.mp3?url'
import pen2 from '../sounds/stylo-2.mp3?url'
import pen3 from '../sounds/stylo-3.mp3?url'
import stamp from '../sounds/tampon.mp3?url'

/** Fades, in seconds. The cut is short enough to feel immediate, and long
 * enough not to click. */
const FADE = { in: 1.5, out: 0.8, cut: 0.03 } as const

/** What the player needs from the browser (replaced in tests). */
export interface SoundTools {
  createContext: () => AudioContext
  load: (url: string) => Promise<ArrayBuffer>
  random: () => number
}

/** Plays the sounds. */
export interface SoundPlayer {
  /** After a click or a key: sounds are allowed from now on. */
  unlock: () => void
  unlocked: () => boolean
  /** Strength of everything, from 0 to 1. */
  setLevel: (level: number) => void
  /** Silence at once while the window is hidden. */
  setHidden: (hidden: boolean) => void
  /** Lights the fire. Out: a function that puts it out. */
  playFire: () => () => void
  /** Plays the short sound of a gesture, once, after some seconds (0 by default). */
  playGesture: (gesture: Gesture, after?: number) => void
}

const browserTools: SoundTools = {
  createContext: () => new AudioContext(),
  load: async (url) => {
    const response = await fetch(url)
    if (!response.ok) {
      throw new Error(`Could not load ${url}: ${response.status}`)
    }
    return response.arrayBuffer()
  },
  random: Math.random,
}

const otherFires = [livelyFire, closeFire, mutedFire]

/** Several recordings of each gesture that comes often, so that it does not repeat itself. */
const gestures: Readonly<Record<Gesture, readonly string[]>> = {
  takeBook: [take1, take2, take3],
  putBook: [put1, put2, put3, put4],
  turnBook: [turn1, turn2, turn3],
  openBook: [page1, page2, page3],
  stamp: [stamp],
  tickBox: [pen1, pen2, pen3],
}

/** A sound that comes later than this after its gesture is not played, in seconds. */
const TOO_LATE = 0.25

/**
 * Moves a volume without a click.
 * In: the volume, its context, the value to reach and the seconds it takes.
 * Out: nothing. Effects: changes what is heard.
 */
function glide(volume: AudioParam, context: AudioContext, value: number, seconds: number): void {
  const now = context.currentTime
  volume.cancelScheduledValues(now)
  volume.setValueAtTime(volume.value, now)
  volume.linearRampToValueAtTime(value, now + seconds)
}

/**
 * Creates the player.
 * In: the browser's tools. Out: the player. Effects: none until it is
 * unlocked; then sound, and network or offline copy (the sound files, the
 * first time they are needed).
 */
export function createSoundPlayer(tools: SoundTools = browserTools): SoundPlayer {
  let context: AudioContext | null = null
  let master: GainNode | null = null
  let level = 0
  let hidden = false
  let holds = 0 // how many parts of the app want the fire
  let burning: { stop: (seconds: number) => void } | null = null
  const kept = new Map<string, Promise<AudioBuffer>>() // the main fire and the gestures
  const lastPlayed = new Map<Gesture, number>()

  /** In: a file. Out: its sound, decoded. Effects: reads the file. */
  const read = async (ctx: AudioContext, url: string) => ctx.decodeAudioData(await tools.load(url))

  /** In: the context and a file. Out: its sound. Effects: reads the file
   * once, and keeps its sound; reads it again after a failure. */
  const readOnce = (ctx: AudioContext, url: string) => {
    const known = kept.get(url)
    if (known) {
      return known
    }
    const sound = read(ctx, url).catch((error: unknown) => {
      kept.delete(url)
      throw error
    })
    kept.set(url, sound)
    return sound
  }

  /** In: the context and the way out. Out: a function that stops the fire
   * over some seconds. Effects: plays the main fire, crossed by the others. */
  const light = (ctx: AudioContext, output: AudioNode) => {
    const hearth = ctx.createGain()
    hearth.gain.value = 0
    hearth.connect(output)
    const sources = new Set<AudioBufferSourceNode>()
    let out = false
    let last: number | null = null

    const start = (buffer: AudioBuffer, to: AudioNode) => {
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.connect(to)
      sources.add(source)
      source.onended = () => {
        sources.delete(source)
        source.disconnect()
      }
      return source
    }

    // One passage after the other. They are counted on the clock of the
    // sound, which stops with it while the window is hidden.
    const visit = async (after: number) => {
      const next = nextVisit(otherFires.length, last, tools.random)
      last = next.fire
      const buffer = await read(ctx, otherFires[next.fire] ?? fire)
      if (out) {
        return
      }
      const volume = ctx.createGain()
      const begin = Math.max(ctx.currentTime, after + next.wait)
      volume.gain.setValueAtTime(0, begin)
      volume.gain.linearRampToValueAtTime(visits.level, begin + visits.fade)
      volume.gain.setValueAtTime(visits.level, begin + next.length - visits.fade)
      volume.gain.linearRampToValueAtTime(0, begin + next.length)
      volume.connect(hearth)
      const source = start(buffer, volume)
      const ended = source.onended
      source.onended = (event) => {
        ended?.call(source, event)
        volume.disconnect()
        if (!out) {
          keepVisiting(ctx.currentTime)
        }
      }
      source.start(begin, next.from, next.length)
    }
    // A file that cannot be read only leaves the main fire alone.
    const keepVisiting = (after: number) => {
      visit(after).catch((error: unknown) => console.error('Could not play another fire', error))
    }

    readOnce(ctx, fire).then(
      (buffer) => {
        if (out) {
          return
        }
        const source = start(buffer, hearth)
        source.loop = true
        source.loopStart = FIRE_LOOP.start
        source.loopEnd = FIRE_LOOP.end
        // Not always the same first cracks.
        source.start(0, FIRE_LOOP.start + tools.random() * (FIRE_LOOP.end - FIRE_LOOP.start))
        glide(hearth.gain, ctx, 1, FADE.in)
        keepVisiting(ctx.currentTime)
      },
      (error: unknown) => {
        console.error('Could not play the fire', error)
        if (!out) {
          burning = null // tried again at the next change
        }
      },
    )

    return {
      stop: (seconds: number) => {
        out = true
        glide(hearth.gain, ctx, 0, seconds)
        sources.forEach((source) => source.stop(ctx.currentTime + seconds))
      },
    }
  }

  /** In: the context. Out: nothing. Effects: reads the sounds of the
   * gestures ahead, so that the first one is heard on time. */
  const prepareGestures = (ctx: AudioContext) => {
    for (const url of Object.values(gestures).flat()) {
      readOnce(ctx, url).catch((error: unknown) => console.error('Could not read the sound of a gesture', error))
    }
  }

  /** In: how long a stop takes. Out: nothing. Effects: lights the fire or
   * puts it out, as it should be now; reads the gestures ahead. */
  const update = (seconds: number) => {
    const wanted = holds > 0 && level > 0
    if (wanted && context && master && !burning) {
      burning = light(context, master)
    } else if (!wanted && burning) {
      burning.stop(seconds)
      burning = null
    }
    if (context && level > 0) {
      prepareGestures(context)
    }
  }

  /** In: nothing. Out: nothing. Effects: pauses or resumes every sound. */
  const followWindow = () => {
    const change = hidden ? context?.suspend() : context?.resume()
    change?.catch((error: unknown) => console.error('Could not pause or resume the sound', error))
  }

  return {
    unlock: () => {
      if (!context) {
        try {
          context = tools.createContext()
        } catch (error) {
          console.error('Could not start the sound', error)
          return
        }
        master = context.createGain()
        master.gain.value = level
        master.connect(context.destination)
      }
      // Safari may pause it by itself, after a call for example.
      if (context.state !== 'running') {
        followWindow()
      }
      update(FADE.out)
    },
    unlocked: () => context !== null,
    setLevel: (value) => {
      level = value
      if (context && master) {
        glide(master.gain, context, value, FADE.cut)
      }
      update(FADE.cut)
    },
    setHidden: (value) => {
      hidden = value
      followWindow()
    },
    playFire: () => {
      holds += 1
      update(FADE.out)
      let held = true
      return () => {
        if (held) {
          held = false
          holds -= 1
          update(FADE.out)
        }
      }
    },
    playGesture: (gesture, after = 0) => {
      if (!context || !master || level === 0 || hidden) {
        return
      }
      const ctx = context
      const output = master
      const files = gestures[gesture]
      const rank = drawOther(files.length, lastPlayed.get(gesture) ?? null, tools.random)
      lastPlayed.set(gesture, rank)
      const asked = ctx.currentTime
      readOnce(ctx, files[rank] ?? '')
        .then((buffer) => {
          if (ctx.currentTime - asked > TOO_LATE) {
            return
          }
          const source = ctx.createBufferSource()
          source.buffer = buffer
          source.connect(output)
          source.onended = () => source.disconnect()
          source.start(asked + after)
        })
        .catch((error: unknown) => console.error('Could not play the sound of a gesture', error))
    },
  }
}
