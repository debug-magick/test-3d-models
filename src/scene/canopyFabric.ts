import { MathUtils } from 'three'
import { clothGrid, Details, type Point } from './details.ts'

function panelPoint(width: number, height: number, u: number, v: number, valance: boolean): Point {
  const x = width * (u - 0.5)
  const along = Math.sin(Math.PI * u)
  const across = Math.sin(Math.PI * v)
  const edge = Math.min(u, 1 - u) * width
  const drape = valance ? 0.018 * along * (1 - v) : 0
  // Small gathers run away from the attachments. Pin both the wall rail and roof edge.
  const gather = Math.sin(48 * edge + v * 7) * Math.exp(-edge * 2.8) * Math.min(1, edge * 10)
  const ripple = Math.sin(14 * x + 5 * v) * 0.006 + Math.sin(23 * x - 3 * v) * 0.003
  const billow = along * (0.023 + ripple) + 0.012 * gather
  // Keep the entire panel outside the collars, including the middle leg on wide frames.
  const z = valance ? billow * (1 - v) * 0.6 : 0.016 + Math.max(0, billow) * across
  return [x, height * (v - 0.5) - drape, z]
}

export function panelCloth(width: number, height: number, valance: boolean) {
  return clothGrid(Math.ceil(width * 24), valance ? 12 : 32, (u, v) => {
    const edge = Math.min(u, 1 - u) * width
    const hem = Math.min(v, 1 - v) * height
    const shade = Math.min(edge, hem) < 0.01 ? 0.67 : 1
    return { point: panelPoint(width, height, u, v, valance), shade }
  })
}

/** Binding is sewn to the actual edge of the draped panel. */
export function panelBinding(width: number, height: number, valance: boolean) {
  const parts = new Details()
  const columns = Math.ceil(width * 24)
  for (const v of [0, 1]) {
    const edge = Array.from({ length: columns + 1 }, (_, i) => panelPoint(width, height, i / columns, v, valance))
    parts.cord('binding', edge, valance ? 0.006 : 0.01)
  }
  if (!valance) {
    for (const u of [0, 1]) {
      parts.rod('binding', panelPoint(width, height, u, 0, false), panelPoint(width, height, u, 1, false), 0.011, 8)
    }
  }
  return parts.build(valance ? 'Valance piping' : 'Wall binding')
}

export function roofCloth(bottom: number, top: number, depth: number, rise: number) {
  const columns = Math.ceil(bottom * 18)
  const geometry = clothGrid(columns, 32, (u, v) => {
    const span = MathUtils.lerp(bottom, top, v)
    const x = (u - 0.5) * span
    const edge = Math.min(u, 1 - u) * span
    const falloff = Math.sin(Math.PI * v)
    const tension = Math.sin(Math.PI * u) * falloff
    const scallop = 0.052 + 0.007 * Math.cos(7 * x + v * 4)
    const gathers = Math.exp(-edge * 2.6) * Math.sin(edge * 35 + v * 3) * Math.min(1, edge * 12)
    const y = rise * v - tension * scallop + 0.016 * gathers * falloff
    const shade = 0.82 + 0.18 * MathUtils.smoothstep(edge, 0, 0.045)
    // Project on the sloping plane to avoid squeezing the print toward the peak.
    return { point: [x, y, depth * (1 - v)], shade, uv: [0.5 + x / bottom, v] }
  })
  if (top === 0) {
    // At a pointed hip the top row collapses. Use a single fan so the tip
    // has a defined normal and no zero-area triangles survive export.
    const indices = Array.from(geometry.index!.array.slice(columns * 6))
    for (let i = 0; i < columns; i++) indices.push(0, columns + 1 + i, columns + 2 + i)
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    const normal = geometry.attributes.normal
    for (let i = 1; i <= columns; i++) normal.setXYZ(i, normal.getX(0), normal.getY(0), normal.getZ(0))
  }
  return geometry
}
