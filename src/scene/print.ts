import * as THREE from 'three'

/** Brand navy used as the fabric/background colour behind any uploaded print. */
export const NAVY = '#21406b'
export const LIME = '#bcd63e'
export const POLE = '#c7ccd3'

/**
 * Load an image URL into an HTMLImageElement.
 * Returns the element via state so React re-renders when the print changes.
 */
export function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.onload = () => resolve(image)
    image.onerror = reject
    image.src = url
  })
}

/**
 * Draw an image onto an offscreen canvas sized to a target aspect ratio, then
 * wrap it in a Three.js texture. This gives every printed panel a clean,
 * correctly-proportioned design with a navy fabric border instead of a
 * stretched/smeared UV map.
 *
 * @param aspect  width / height of the surface the texture maps onto
 * @param mode    'contain' preserves proportions. 'expand' fills part of
 *                the empty width. 'cover' fills the panel by cropping.
 */
export function makeFittedTexture(
  image: HTMLImageElement,
  aspect: number,
  mode: 'contain' | 'expand' | 'cover' = 'contain',
  bg: string = NAVY,
): THREE.CanvasTexture {
  // Size the canvas by area (~1.2 MP) instead of a fixed width, so very wide
  // panels (like the valance band) keep enough vertical resolution.
  const area = 1.2e6
  const canvasWidth = Math.min(4096, Math.max(2, Math.round(Math.sqrt(area * aspect))))
  const canvasHeight = Math.min(4096, Math.max(2, Math.round(canvasWidth / aspect)))

  const canvas = document.createElement('canvas')
  canvas.width = canvasWidth
  canvas.height = canvasHeight
  const context = canvas.getContext('2d')!
  context.fillStyle = bg
  context.fillRect(0, 0, canvasWidth, canvasHeight)

  const imageWidth = image.naturalWidth
  const imageHeight = image.naturalHeight
  const scale =
    mode === 'cover'
      ? Math.max(canvasWidth / imageWidth, canvasHeight / imageHeight)
      : Math.min(canvasWidth / imageWidth, canvasHeight / imageHeight)
  let drawWidth = imageWidth * scale
  const drawHeight = imageHeight * scale

  // Keep the existing horizontal expansion for standard rectangular panels.
  if (mode === 'expand' && drawWidth < canvasWidth) {
    drawWidth += (canvasWidth - drawWidth) * 0.65
  }

  context.drawImage(image, (canvasWidth - drawWidth) / 2, (canvasHeight - drawHeight) / 2, drawWidth, drawHeight)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  texture.needsUpdate = true
  return texture
}

/** Sample branding that reads like a finished printed product, at any aspect. */
export function makeBrandTexture(aspect: number, vertical = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = Math.min(2048, Math.round(1024 / aspect))
  const context = canvas.getContext('2d')!
  const { width: canvasWidth, height: canvasHeight } = canvas
  context.fillStyle = NAVY
  context.fillRect(0, 0, canvasWidth, canvasHeight)
  context.fillStyle = '#294b78'
  context.beginPath()
  context.moveTo(canvasWidth * 0.62, canvasHeight)
  context.lineTo(canvasWidth, canvasHeight * 0.1)
  context.lineTo(canvasWidth, canvasHeight)
  context.fill()
  context.fillStyle = LIME
  const stripe = aspect > 8 ? 0.05 : 0.025
  context.fillRect(0, canvasHeight * (0.965 - stripe), canvasWidth, canvasHeight * stripe)
  context.save()
  context.translate(canvasWidth / 2, canvasHeight * 0.48)
  if (vertical) {
    context.rotate(-Math.PI / 2)
  }
  const width = vertical ? canvasHeight * 0.76 : canvasWidth * 0.73
  const fontSize = Math.min(width / 4.3, (vertical ? canvasWidth : canvasHeight) * 0.45)
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillStyle = '#ffffff'
  context.font = `800 ${fontSize}px Arial, sans-serif`
  context.fillText('packeze', 0, 0)
  if (!vertical && aspect < 4) {
    context.font = `500 ${fontSize * 0.12}px Arial, sans-serif`
    context.fillStyle = '#d3deec'
    context.fillText('MAKE YOUR BRAND SEEN.', 0, fontSize * 0.72)
  }
  context.restore()
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

/**
 * Wrap an image (e.g. the Packeze logo) in a texture that keeps its alpha
 * channel, for transparent decals printed onto fabric surfaces.
 */
export function makeAlphaTexture(image: HTMLImageElement): THREE.Texture {
  const texture = new THREE.Texture(image)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  texture.needsUpdate = true
  return texture
}

/** Paint directly onto the sloping panel, with the whole image inside its hips. */
export function makeRoofTexture(
  image: HTMLImageElement,
  bottom: number,
  top: number,
  slope: number,
  style: 'artwork' | 'icon' | 'lockup',
) {
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  const pixelsPerMeter = canvas.width / bottom
  canvas.height = Math.round(slope * pixelsPerMeter)
  const context = canvas.getContext('2d')!
  context.fillStyle = NAVY
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.translate(canvas.width / 2, canvas.height * 0.6)
  context.scale(pixelsPerMeter, pixelsPerMeter)
  const aspect = image.naturalWidth / image.naturalHeight
  const imageWidth = style === 'icon' ? 0.56 : 0.36
  // At the upper edge of an image of height h the panel is narrower by
  // h * (bottom - top) / (2 * slope). Solve for h while leaving a seam allowance.
  const availableWidth = bottom * 0.6 + top * 0.4 - 0.12
  const height = style === 'artwork'
    ? Math.min(slope * 0.72, availableWidth / (aspect + (bottom - top) / (2 * slope)))
    : imageWidth / Math.max(1, aspect)
  const width = height * aspect
  const centerY = style === 'lockup' ? -0.15 : 0
  context.drawImage(image, -width / 2, centerY - height / 2, width, height)
  if (style === 'lockup') {
    context.fillStyle = '#ffffff'
    context.font = 'italic 700 172px Arial, sans-serif'
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.scale(0.00115, 0.00115)
    context.fillText('packeze', 0, 153)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

/**
 * Normalise ShapeGeometry UVs to the geometry's bounding box (0..1) so a fitted
 * texture maps predictably across an irregular silhouette (e.g. a feather flag).
 * Optionally mirror horizontally so a mirrored flag keeps readable text.
 */
export function normaliseShapeUVs(geometry: THREE.BufferGeometry, flipX = false) {
  geometry.computeBoundingBox()
  const bounds = geometry.boundingBox!
  const min = bounds.min
  const size = new THREE.Vector3()
  bounds.getSize(size)

  const positions = geometry.attributes.position
  const textureCoordinates = new Float32Array(positions.count * 2)
  for (let i = 0; i < positions.count; i++) {
    let u = (positions.getX(i) - min.x) / (size.x || 1)
    const v = (positions.getY(i) - min.y) / (size.y || 1)
    if (flipX) {
      u = 1 - u
    }
    textureCoordinates[i * 2] = u
    textureCoordinates[i * 2 + 1] = v
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(textureCoordinates, 2))
}
