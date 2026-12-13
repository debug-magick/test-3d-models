import { MathUtils } from 'three'
import { clothGrid, Details, type Point } from './details.ts'

const RIM = 0.013
const FOOT_INSET = 0.074

/** Each panel wraps 45° around both corners. Neighbours meet along the same
 * rounded seam, even when the end panels are much narrower than the front. */
function skirtPoint(width: number, depth: number, height: number, u: number, v: number): Point {
  const edge = Math.min(u, 1 - u) * width
  const side = Math.sign(u - 0.5)
  const tension = Math.sin(Math.PI * v)
  const inset = 0.019 * (1 - v) + 0.046 * tension
  const radius = 0.012 + 0.033 * (1 - v) + 0.017 * tension
  const corner = Math.max(0, Math.PI / 4 - edge / radius)
  const flat = MathUtils.smoothstep(edge, 0, 0.12)
  const span = (width / 2 - inset - radius) / (width / 2 - radius * Math.PI / 4)
  const x = corner > 0 ? side * (width / 2 - inset - radius + radius * Math.sin(corner)) : (u - 0.5) * width * span
  const arch = Math.pow(Math.sin(Math.PI * u), 0.83)
  const bottom = 0.004 + arch * Math.min(0.152, width * 0.15)
  const y = MathUtils.lerp(bottom, height - RIM, v)

  // Fan folds radiate from the foot pockets. The middle stays stretched.
  const tuck = 0.037 * tension * arch
  const fan = Math.sin(38 * edge / (0.62 + v) - 6 * v) + 0.5 * Math.sin(69 * edge - 12 * v)
  const gather = Math.exp(-edge * 5) * Math.pow(1 - v, 1.65) * fan * (0.006 + 0.012 * MathUtils.smoothstep(v, 0, 0.14))
  const topFold = 0.004 * Math.exp(-edge * 3) * Math.sin(42 * edge + 14 * v) * v ** 4
  const z = depth / 2 - inset - radius * (1 - Math.cos(corner)) - tuck + flat * (gather + topFold) * (1 - v)
  return [x, y, z]
}

export function skirtCloth(width: number, depth: number, height: number) {
  // Cluster samples along the sewn edges for an actual folded hem and foot pockets.
  const columns = Math.max(52, Math.ceil(width * 44))
  return clothGrid(columns, 34, (s, t) => {
    const u = (1 - Math.cos(Math.PI * s)) / 2
    const v = (1 - Math.cos(Math.PI * t)) / 2
    const edge = Math.min(u, 1 - u) * width
    const point = skirtPoint(width, depth, height, u, v)
    const pocket = MathUtils.smoothstep(edge + v * 0.68, 0.062, 0.082)
    const hem = Math.min(v, 1 - v) * height
    const shade = (0.42 + 0.58 * pocket) * (hem < 0.012 ? 0.69 : 1)
    point[2] += 0.0025 * Math.sin(hem * 240) * Math.exp(-hem * 70) * MathUtils.smoothstep(edge, 0, 0.045)
    return { point, shade, uv: [u, v] }
  })
}

export function tableDetails(width: number, depth: number, height: number) {
  const parts = new Details()
  const mountHeight = height - 0.037
  for (const side of [-1, 1]) {
    const mountX = side * width * 0.32
    parts.beam('graphite', [mountX, mountHeight, -depth * 0.31], [mountX, mountHeight, depth * 0.31], 0.024, 0.024)
    for (const end of [-1, 1]) {
      const footX = side * (width / 2 - FOOT_INSET)
      const footZ = end * (depth / 2 - FOOT_INSET)
      const mountZ = end * depth * 0.265
      parts.rod('graphite', [footX, 0.012, footZ], [mountX, mountHeight, mountZ], 0.014)
      parts.rod('rubber', [footX, 0, footZ], [footX, 0.026, footZ], 0.021, 12, 0.017)
      parts.box('steel', [0.066, 0.032, 0.046], [mountX, mountHeight, mountZ], 0.004)
      const seam = Array.from({ length: 25 }, (_, i): Point => {
        const [x, y, z] = skirtPoint(width, depth, height, 1, i / 24)
        return [side * x, y, end * z]
      })
      parts.cord('binding', seam, 0.004)
    }
    for (const [span, other, yaw] of [[width, depth, 0], [depth, width, Math.PI / 2]]) {
      const hem = Array.from({ length: 57 }, (_, i): Point => {
        const u = (1 - Math.cos(Math.PI * i / 56)) / 2
        const [x, y, z] = skirtPoint(span, other, height, u, 0)
        return yaw === 0 ? [x, y, side * z] : [side * z, y, x]
      })
      parts.cord('binding', hem, 0.0045, 64)
    }
  }
  return parts.build('Folding table and sewn edges')
}
