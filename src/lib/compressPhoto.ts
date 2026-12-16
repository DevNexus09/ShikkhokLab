const LONGEST_SIDE = 2000
const JPEG_QUALITY = 0.8

/** Shrinks a photo to at most 2000 px as JPEG: a 6 MB phone photo becomes about 500 KB. */
export async function compressPhoto(file: Blob): Promise<Blob> {
  let image: ImageBitmap
  try {
    image = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new Error('This photo could not be opened. Use a JPG or PNG file.')
  }
  const scale = Math.min(1, LONGEST_SIDE / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(image.width * scale)
  canvas.height = Math.round(image.height * scale)
  canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('This photo could not be prepared.'))),
      'image/jpeg',
      JPEG_QUALITY,
    ),
  )
}
