import { afterEach, describe, expect, it, vi } from 'vitest'
import { fitWithin, preparePicture, UnreadablePictureError } from './pictures'

afterEach(() => vi.unstubAllGlobals())

describe('fitWithin', () => {
  it('shrinks a large picture and keeps its proportions', () => {
    expect(fitWithin(4000, 3000, 1200)).toEqual({ width: 1200, height: 900 })
    expect(fitWithin(1000, 5000, 1200)).toEqual({ width: 240, height: 1200 })
  })

  it('does not enlarge a small one, nor flatten a very thin one', () => {
    expect(fitWithin(300, 200, 1200)).toEqual({ width: 300, height: 200 })
    expect(fitWithin(10000, 1, 1200)).toEqual({ width: 1200, height: 1 })
  })
})

describe('preparePicture', () => {
  it('draws the picture smaller, on white, and gives a JPEG', async () => {
    const drawImage = vi.fn()
    const close = vi.fn()
    const canvas = {
      width: 0,
      height: 0,
      getContext: () => ({ fillStyle: '', fillRect: vi.fn(), drawImage }),
      toDataURL: (type: string) => `data:${type};base64,x`,
    }
    vi.stubGlobal('createImageBitmap', () => Promise.resolve({ width: 2400, height: 1200, close }))
    vi.stubGlobal('document', { createElement: () => canvas })
    expect(await preparePicture(new Blob())).toBe('data:image/jpeg;base64,x')
    expect(canvas).toMatchObject({ width: 1200, height: 600 })
    expect(drawImage).toHaveBeenCalledOnce()
    expect(close).toHaveBeenCalledOnce()
  })

  it('reports a file that is not a readable picture', async () => {
    vi.stubGlobal('createImageBitmap', () => Promise.reject(new Error('bad')))
    await expect(preparePicture(new Blob(['text']))).rejects.toBeInstanceOf(UnreadablePictureError)
  })
})
