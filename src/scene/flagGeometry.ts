import * as THREE from 'three'
import { Details, type Point } from './details.ts'
import { FLAG_BASE_HALF_WIDTH, FLAG_SAIL_WIDTHS, SAIL_HEIGHT, SAIL_GROUND_CLEARANCE, type FlagShape } from './sizes.ts'

// Each silhouette is expressed in fractions of the sail width and height.
// The sleeve follows the same leading curves as the print, up to the free edge.
function flagOutline(shape: FlagShape) {
  const outline = new THREE.Shape()
  let sleeveCurves = 1
  switch (shape) {
    case 'feather':
      outline.moveTo(0, 0.04)
      outline.lineTo(0, 1)
      outline.quadraticCurveTo(0.05, 1.04, 0.45, 0.96)
      sleeveCurves = outline.curves.length
      outline.quadraticCurveTo(0.92, 0.86, 1, 0.68)
      outline.quadraticCurveTo(0.94, 0.3, 0.72, 0.05)
      outline.quadraticCurveTo(0.3, -0.02, 0, 0.04)
      break
    case 'teardrop':
      outline.moveTo(0, 0.02)
      outline.lineTo(0, 0.68)
      outline.quadraticCurveTo(0.03, 1.03, 0.52, 0.97)
      outline.quadraticCurveTo(1.04, 0.85, 0.98, 0.48)
      sleeveCurves = outline.curves.length
      outline.quadraticCurveTo(0.78, 0.08, 0.14, 0)
      outline.quadraticCurveTo(0.03, 0, 0, 0.02)
      break
    case 'rectangle':
      outline.moveTo(0, 0)
      outline.lineTo(0, 1)
      outline.lineTo(1, 1)
      outline.lineTo(1, 0)
  }
  outline.closePath()
  const points = outline.getPoints(100)
  const bounds = new THREE.Box2().setFromPoints(points)
  // Fit the complete flag, including the sleeve or elbow, to its rated height.
  const height = (SAIL_HEIGHT - (shape === 'rectangle' ? 0.0225 : 0.019)) / bounds.max.y
  const width = FLAG_SAIL_WIDTHS[shape]
  const profile = points.map(({ x, y }) => new THREE.Vector2(x * width, y * height))
  return { profile, sleeve: outline.curves.slice(0, sleeveCurves), height, width }
}

function sleevePath(shape: FlagShape, orientation: 1 | -1) {
  const { sleeve, height, width } = flagOutline(shape)
  const world = (p: THREE.Vector2) => new THREE.Vector3(orientation * p.x * width, SAIL_GROUND_CLEARANCE + p.y * height, 0)
  const path = new THREE.CurvePath<THREE.Vector3>()
  for (const curve of sleeve) {
    if (curve instanceof THREE.QuadraticBezierCurve) {
      path.add(new THREE.QuadraticBezierCurve3(world(curve.v0), world(curve.v1), world(curve.v2)))
    } else {
      path.add(new THREE.LineCurve3(world(curve.getPoint(0)), world(curve.getPoint(1))))
    }
  }
  return path
}

export function flagStand(shape: FlagShape, orientation: 1 | -1) {
  const parts = new Details()
  const sleeve = sleevePath(shape, orientation)
  const base = sleeve.getPoint(0).y

  // Four splayed, folding legs sit on individual rubber shoes below the swivel.
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      const axis = (r: number, y: number): Point => [x * r, y, z * r]
      const foot = FLAG_BASE_HALF_WIDTH - 0.028
      parts.rod('graphite', axis(0.01, 0.053), axis(foot, 0.018), 0.014, 12, 0.011)
      parts.rod('steel', axis(0.018, 0.052), axis(0.045, 0.048), 0.016)
      parts.box('rubber', [0.049, 0.027, 0.03], axis(foot, 0.0135), 0.007, -x * z * Math.PI / 4)
      parts.rod('steel', axis(foot, 0.027), axis(foot, 0.031), 0.005, 8)
    }
  }
  const ring = (y: number): Point => [0, y, 0]
  parts.rod('graphite', ring(0.024), ring(0.069), 0.047, 20, 0.042)
  parts.rod('rubber', ring(0.069), ring(0.079), 0.043, 20)
  parts.rod('steel', ring(0.079), ring(0.106), 0.034, 20, 0.024)
  parts.rod('aluminum', ring(0.106), ring(0.161), 0.016)
  parts.rod('rubber', ring(0.151), ring(0.174), 0.022)
  parts.rod('graphite', ring(0.17), ring(base + 0.01), 0.016, 14, 0.013)

  // A bungee runs from the sliding clamp to the eyelet at the sleeve hem.
  parts.rod('steel', ring(0.26), ring(0.292), 0.019)
  parts.box('graphite', [0.037, 0.019, 0.018], [0.021 * orientation, 0.275, 0], 0.003)
  parts.rod('rubber', ring(base - 0.015), ring(base + 0.055), 0.023)
  parts.box('rubber', [0.055, 0.04, 0.012], [orientation * 0.023, base + 0.008, 0], 0.004)
  parts.rod('steel', [orientation * 0.035, base, -0.008], [orientation * 0.035, base, 0.008], 0.009)
  for (const z of [-0.008, 0.008]) {
    parts.rod('rubber', [orientation * 0.031, 0.275, z], [orientation * 0.035, base, z], 0.003, 6)
  }

  parts.add('rubber', new THREE.TubeGeometry(sleeve, 128, 0.019, 10))
  const tip = sleeve.getPoint(1)
  parts.add('graphite', new THREE.SphereGeometry(0.02, 12, 6).translate(tip.x, tip.y, 0))
  if (shape === 'rectangle') {
    const end = orientation * FLAG_SAIL_WIDTHS[shape]
    parts.rod('rubber', ring(tip.y), [end, tip.y, 0], 0.016)
    parts.rod('graphite', [end - orientation * 0.02, tip.y, 0], [end + orientation * 0.008, tip.y, 0], 0.019)
    parts.box('graphite', [0.045, 0.045, 0.044], ring(tip.y), 0.008)
  }
  return parts.build('Cross base, swivel and pole sleeve')
}

/** Rounded hems and a little relaxed tension remain visible when the wind stops. */
export function flagCloth(shape: FlagShape, orientation: 1 | -1) {
  const { profile: outline, width } = flagOutline(shape)
  const ys = outline.map((p) => p.y)
  const bottom = Math.min(...ys)
  const top = Math.max(...ys)
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const anchors: number[] = []
  const shades: number[] = []
  const columns = 24
  const rows = 80
  for (let row = 0; row <= rows; row++) {
    // Concentrate rows near the curved ends so the pole and cloth meet at the tip.
    const y = bottom + (top - bottom) * (0.5 - 0.49999 * Math.cos(Math.PI * row / rows))
    const hits: number[] = []
    for (let j = 0; j < outline.length - 1; j++) {
      const a = outline[j]
      const b = outline[j + 1]
      if ((a.y <= y && b.y > y) || (b.y <= y && a.y > y)) {
        hits.push(a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y))
      }
    }
    const left = hits.length ? Math.min(...hits) : 0
    const right = hits.length ? Math.max(...hits) : 0
    for (let col = 0; col <= columns; col++) {
      const x = THREE.MathUtils.lerp(left, right, col / columns)
      // Pin the teardrop to its curved trailing pole as well as its mast.
      const curvedPole = shape === 'teardrop' ? THREE.MathUtils.smoothstep(y, SAIL_HEIGHT * 0.34, SAIL_HEIGHT * 0.48) : 0
      const anchor = 1 - curvedPole * (1 - Math.sin((Math.PI * col) / columns))
      const weight = anchor * (x / width) * (1 - THREE.MathUtils.smoothstep(y, SAIL_HEIGHT * 0.7, SAIL_HEIGHT))
      const curl = 0.037 * Math.sin(6 * x + 3.8 * y) + 0.009 * Math.sin(14 * x - 9 * y)
      const hem = Math.min(x - left, right - x, y - bottom, top - y)
      const shade = 0.52 + 0.48 * THREE.MathUtils.smoothstep(hem, 0, 0.014)
      shades.push(shade, shade, shade)
      positions.push(orientation * x, y, weight * curl)
      anchors.push(anchor)
      uvs.push(x / width, (y - bottom) / (top - bottom))
      if (row < rows && col < columns) {
        const i = row * (columns + 1) + col
        if (orientation > 0) {
          indices.push(i, i + 1, i + columns + 1, i + 1, i + columns + 2, i + columns + 1)
        } else {
          indices.push(i, i + columns + 1, i + 1, i + 1, i + columns + 1, i + columns + 2)
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setAttribute('windAnchor', new THREE.Float32BufferAttribute(anchors, 1))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  geometry.computeBoundingSphere()
  geometry.boundingSphere!.radius += 0.15
  return geometry
}
