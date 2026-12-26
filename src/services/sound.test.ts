import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FIRE_LOOP } from '../domain/sound'
import { createSoundPlayer, type SoundTools } from './sound'

/** A sound source that only notes what it is asked. */
interface FakeSource {
  buffer: object | null
  loop: boolean
  loopStart: number
  loopEnd: number
  start: ReturnType<typeof vi.fn>
  stop: ReturnType<typeof vi.fn>
  onended: ((event: Event) => void) | null
}

/** In: nothing. Out: false tools of the browser, with what they noted. Effects: none. */
function fakeTools() {
  const sources: FakeSource[] = []
  const gains: { value: number; ramps: number[] }[] = []
  const context = {
    currentTime: 0,
    state: 'running',
    destination: {},
    suspend: vi.fn(() => Promise.resolve()),
    resume: vi.fn(() => Promise.resolve()),
    decodeAudioData: vi.fn(() => Promise.resolve({})),
    createGain: () => {
      const noted = { value: 1, ramps: [] as number[] }
      gains.push(noted)
      const gain = {
        get value() {
          return noted.value
        },
        set value(value: number) {
          noted.value = value
        },
        cancelScheduledValues: vi.fn(),
        setValueAtTime: vi.fn(),
        linearRampToValueAtTime: (value: number) => noted.ramps.push(value),
      }
      return { gain, connect: vi.fn(), disconnect: vi.fn() }
    },
    createBufferSource: () => {
      const source = {
        loop: false, loopStart: 0, loopEnd: 0, buffer: null, onended: null,
        start: vi.fn(), stop: vi.fn(), connect: vi.fn(), disconnect: vi.fn(),
      }
      sources.push(source)
      return source
    },
  }
  const load = vi.fn((url: string) => Promise.resolve(new ArrayBuffer(url.length)))
  const createContext = vi.fn(() => context as unknown as AudioContext)
  const tools: SoundTools = { createContext, load, random: () => 0.5 }
  return { tools, sources, gains, context, load, createContext }
}

/** In: nothing. Out: a promise resolved once the pending ones are. Effects: none. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => undefined))
afterEach(() => vi.restoreAllMocks())

describe('the sound player', () => {
  it('creates and loads nothing before a click', async () => {
    const { tools, load, createContext } = fakeTools()
    const player = createSoundPlayer(tools)
    player.setLevel(0.5)
    player.playFire()
    await settle()
    expect(createContext).not.toHaveBeenCalled()
    expect(load).not.toHaveBeenCalled()
    expect(player.unlocked()).toBe(false)
  })

  it('loops the fire after a click, and plans the passage of another one', async () => {
    const { tools, sources } = fakeTools()
    const player = createSoundPlayer(tools)
    player.setLevel(0.5)
    player.playFire()
    player.unlock()
    await settle()
    expect(sources).toHaveLength(2)
    expect(sources[0]).toMatchObject({ loop: true, loopStart: FIRE_LOOP.start, loopEnd: FIRE_LOOP.end })
    expect(sources[1]?.loop).toBe(false)
    expect(sources[1]?.start.mock.calls[0]?.[0]).toBeGreaterThan(0)
  })

  it('plans another passage when one ends', async () => {
    const { tools, sources } = fakeTools()
    const player = createSoundPlayer(tools)
    player.setLevel(0.5)
    player.playFire()
    player.unlock()
    await settle()
    sources[1]?.onended?.(new Event('ended'))
    await settle()
    expect(sources).toHaveLength(3)
  })

  it('puts every fire out when the page is left', async () => {
    const { tools, sources } = fakeTools()
    const player = createSoundPlayer(tools)
    player.setLevel(0.5)
    const leave = player.playFire()
    player.unlock()
    await settle()
    leave()
    leave() // a second call changes nothing
    expect(sources.every((source) => source.stop.mock.calls.length === 1)).toBe(true)
    player.playFire()
    await settle()
    expect(sources).toHaveLength(4)
  })

  it('cuts the sound at once, and does not load anything while it is off', async () => {
    const { tools, sources, gains, load } = fakeTools()
    const player = createSoundPlayer(tools)
    player.setLevel(0)
    player.playFire()
    player.unlock()
    await settle()
    expect(load).not.toHaveBeenCalled()
    player.setLevel(0.5)
    await settle()
    player.setLevel(0)
    expect(gains[0]?.ramps.at(-1)).toBe(0)
    expect(sources[0]?.stop.mock.calls[0]?.[0]).toBeLessThan(0.1)
  })

  it('stays silent if the page is left while the file loads', async () => {
    const { tools, sources } = fakeTools()
    const player = createSoundPlayer(tools)
    player.setLevel(0.5)
    const leave = player.playFire()
    player.unlock()
    leave()
    await settle()
    expect(sources).toHaveLength(0)
  })

  it('pauses while the window is hidden', () => {
    const { tools, context } = fakeTools()
    const player = createSoundPlayer(tools)
    player.setHidden(true) // before any click: nothing to pause
    player.setHidden(false)
    player.unlock()
    player.setHidden(true)
    expect(context.suspend).toHaveBeenCalledTimes(1)
    player.setHidden(false)
    expect(context.resume).toHaveBeenCalledTimes(1)
  })

  it('tries again after a file could not be read', async () => {
    const { tools, sources, load } = fakeTools()
    load.mockRejectedValueOnce(new Error('offline'))
    const player = createSoundPlayer(tools)
    player.setLevel(0.5)
    player.playFire()
    player.unlock()
    await settle()
    expect(sources).toHaveLength(0)
    player.unlock()
    await settle()
    expect(sources[0]?.loop).toBe(true)
  })

  it('plays a gesture once, with another recording the next time', async () => {
    const { tools, sources } = fakeTools()
    const player = createSoundPlayer(tools)
    player.setLevel(0.5)
    player.unlock()
    player.playGesture('putBook')
    player.playGesture('putBook')
    await settle()
    expect(sources).toHaveLength(2)
    expect(sources[0]).toMatchObject({ loop: false })
    expect(sources[0]?.buffer).not.toBe(sources[1]?.buffer)
  })

  it('keeps gestures silent before a click, while the sound is off and while the window is hidden', async () => {
    const { tools, sources } = fakeTools()
    const player = createSoundPlayer(tools)
    player.setLevel(0.5)
    player.playGesture('takeBook')
    player.unlock()
    player.setLevel(0)
    player.playGesture('takeBook')
    player.setLevel(0.5)
    player.setHidden(true)
    player.playGesture('takeBook')
    await settle()
    expect(sources).toHaveLength(0)
  })

  it('waits before a gesture whose movement takes time', async () => {
    const { tools, sources, context } = fakeTools()
    const player = createSoundPlayer(tools)
    player.setLevel(0.5)
    player.unlock()
    context.currentTime = 3
    player.playGesture('stamp', 0.25)
    await settle()
    expect(sources[0]?.start).toHaveBeenCalledWith(3.25)
  })

  it('reads the gestures ahead, each file once', async () => {
    const { tools, load } = fakeTools()
    const player = createSoundPlayer(tools)
    player.setLevel(0.5)
    player.unlock()
    await settle()
    const read = load.mock.calls.length
    expect(read).toBeGreaterThan(0)
    player.playGesture('openBook')
    player.unlock()
    await settle()
    expect(load).toHaveBeenCalledTimes(read)
  })

  it('drops the sound of a gesture that comes too late', async () => {
    const { tools, sources, context } = fakeTools()
    const player = createSoundPlayer(tools)
    player.setLevel(0.5)
    player.unlock()
    player.playGesture('turnBook')
    context.currentTime = 2
    await settle()
    expect(sources).toHaveLength(0)
  })

  it('does not fail when the browser has no sound', () => {
    const { tools } = fakeTools()
    const player = createSoundPlayer({
      ...tools,
      createContext: () => {
        throw new Error('no sound')
      },
    })
    expect(() => player.unlock()).not.toThrow()
    expect(player.unlocked()).toBe(false)
  })
})
