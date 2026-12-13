import type { ClearRect } from './Ground'
import type { Framing } from './layout'

export const PERSON_HEIGHT = 1.75
// Include the open hand in the presenting pose, also after the slight body turn.
const PERSON_LEFT = -0.34
const PERSON_RIGHT = 0.72
const PERSON_DEPTH = 0.65
const PRODUCT_GAP = 0.4

/** All dimensions remain in meters, including when comparing with the pen. */
export function getScaleReferenceLayout(product: Framing) {
  const productLeft = product.target[0] - product.width / 2
  const position: [number, number, number] = [
    productLeft - PRODUCT_GAP - PERSON_RIGHT,
    0,
    product.target[2] + product.depth * 0.15,
  ]
  const left = position[0] + PERSON_LEFT
  const right = product.target[0] + product.width / 2
  const bottom = Math.min(0, product.target[1] - product.height / 2)
  const top = Math.max(PERSON_HEIGHT, product.target[1] + product.height / 2)
  const back = Math.min(product.target[2] - product.depth / 2, position[2] - PERSON_DEPTH / 2)
  const front = Math.max(product.target[2] + product.depth / 2, position[2] + PERSON_DEPTH / 2)
  const width = right - left
  const height = top - bottom
  const depth = front - back
  const framing: Framing = {
    target: [(left + right) / 2, (bottom + top) / 2, (back + front) / 2],
    width,
    height,
    depth,
    radius: Math.hypot(width / 2, height / 2, depth / 2),
  }
  const clearance: ClearRect = {
    x: position[0] + (PERSON_LEFT + PERSON_RIGHT) / 2,
    z: position[2],
    hw: (PERSON_RIGHT - PERSON_LEFT) / 2,
    hd: PERSON_DEPTH / 2,
  }
  return { position, framing, clearance }
}
