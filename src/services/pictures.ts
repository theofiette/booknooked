// Pictures chosen by the user for a reading sheet: made smaller before
// they are stored, so that they fill neither the browser nor the backup.

/** Longest side of a stored picture, in pixels. */
const MAX_SIDE = 1200

/** JPEG quality, from 0 to 1. */
const QUALITY = 0.82

/** Thrown when a file is not a picture this browser can read. */
export class UnreadablePictureError extends Error {
  /**
   * In: the cause. Out: the error. Effects: none.
   */
  constructor(options?: { cause?: unknown }) {
    super('Unreadable picture', options)
    this.name = 'UnreadablePictureError'
  }
}

/**
 * Fits a size in a square, keeping its proportions.
 * In: the width, the height and the side of the square. Out: the new size
 * in whole pixels (at least 1); a smaller picture is not enlarged.
 * Effects: none.
 */
export function fitWithin(width: number, height: number, side: number): { width: number; height: number } {
  const scale = Math.min(1, side / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

/**
 * Prepares a picture file for storage.
 * In: the file. Out: the picture as a JPEG data address, at most
 * MAX_SIDE wide or high, on white where it was transparent. Effects: none
 * (draws on a canvas that is never shown). Throws UnreadablePictureError
 * if the browser cannot read the file.
 */
export async function preparePicture(file: Blob): Promise<string> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch (error) {
    throw new UnreadablePictureError({ cause: error })
  }
  const { width, height } = fitWithin(bitmap.width, bitmap.height, MAX_SIDE)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) {
    throw new Error('No 2D canvas in this browser')
  }
  context.fillStyle = 'white'
  context.fillRect(0, 0, width, height)
  context.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', QUALITY)
}
