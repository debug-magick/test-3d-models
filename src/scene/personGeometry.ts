import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { PERSON_HEIGHT } from './scaleReference.ts'
import { personHead } from './personHead.ts'
import armAnatomy from '../assets/scale-person/arm.json' with { type: 'json' }

const CLOTH_COLUMNS = 48

type Vec3 = [number, number, number]
type Ring = [height: number, halfWidth: number, halfDepth: number, centerX?: number, centerZ?: number]
type Surface = { name: string; color: string; roughness: number; parts: THREE.BufferGeometry[] }

/** Loft fitted clothing and anatomical sections, with subtle cloth folds. */
function sectionGeometry(rings: Ring[], folds = 0, capped = true) {
  const shape = new THREE.CatmullRomCurve3(rings.map(([y, x, z]) => new THREE.Vector3(x, y, z)))
  const centers = new THREE.CatmullRomCurve3(rings.map(([, , , x = 0, z = 0]) => new THREE.Vector3(x, 0, z)))
  const rows = (rings.length - 1) * (folds ? 5 : 3)
  const columns = folds ? CLOTH_COLUMNS : 32
  const positions: number[] = []
  const indices: number[] = []
  for (let row = 0; row <= rows; row++) {
    const t = row / rows
    const radius = shape.getPoint(t)
    const center = centers.getPoint(t)
    for (let column = 0; column < columns; column++) {
      const angle = (column / columns) * Math.PI * 2
      const wave = folds * Math.sin(Math.PI * t) * (
        Math.sin(angle * 7 + t * 16) * 0.45 + Math.sin(angle * 11 - t * 23) * 0.25
      )
      positions.push(center.x + Math.cos(angle) * (radius.x + wave), radius.y, center.z + Math.sin(angle) * (radius.z + wave))
      if (row < rows) {
        const a = row * columns + column
        const b = row * columns + (column + 1) % columns
        indices.push(a, a + columns, b, a + columns, b + columns, b)
      }
    }
  }
  for (const top of capped ? [false, true] : []) {
    const ring = rings[top ? rings.length - 1 : 0]
    const center = positions.length / 3
    positions.push(ring[3] ?? 0, ring[0], ring[4] ?? 0)
    const offset = top ? rows * columns : 0
    for (let column = 0; column < columns; column++) {
      const a = offset + column
      const b = offset + (column + 1) % columns
      indices.push(center, top ? b : a, top ? a : b)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  return geometry
}

/** Shape the side seams around the knee and gather the fabric over the shoe. */
function trouserGeometry(side: number, x: number, z: number) {
  const profiles: [number, number, number][] = [
    [0.096, 0.045, 0.046], [0.109, 0.046, 0.047],
    [0.13, 0.045, 0.045], [0.162, 0.048, 0.05],
    [0.223, 0.046, 0.048], [0.36, 0.054, 0.057],
    [0.448, 0.052, 0.056], [0.499, 0.054, 0.058],
    [0.55, 0.057, 0.06], [0.685, 0.07, 0.079],
    [0.858, 0.079, 0.094], [0.976, 0.078, 0.098],
  ]
  const rings: Ring[] = profiles.map(([y, width, depth]) => {
    const t = THREE.MathUtils.clamp((y - 0.1) / 0.758, 0, 1)
    const knee = Math.exp(-(((y - 0.488) / 0.118) ** 2))
    return [y, width, depth,
      THREE.MathUtils.lerp(x, side * 0.082, t),
      THREE.MathUtils.lerp(z, -0.008, t) + knee * (side > 0 ? 0.018 : 0.034),
    ]
  })
  const geometry = sectionGeometry(rings, 0.002, false)
  const p = geometry.attributes.position
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i)
    const angle = (i % CLOTH_COLUMNS) / CLOTH_COLUMNS * Math.PI * 2
    const outward = side * Math.cos(angle)
    const front = Math.sin(angle)
    const knee = Math.exp(-(((y - 0.47) / 0.059) ** 2))
    const ankle = Math.exp(-(((y - 0.158) / 0.045) ** 2))
    const fold = 0.004 * (ankle + knee * (0.6 - 0.38 * front))
      * Math.sin(121 * y + 2.8 * outward + front + side)
    const blend = THREE.MathUtils.smoothstep(y, 0.685, 0.976)
    // The inner halves of the two top rings meet along one saddle-shaped seam.
    p.setXYZ(i,
      THREE.MathUtils.lerp(p.getX(i) + Math.cos(angle) * fold, side * Math.max(0, outward) * 0.158, blend),
      y - 0.176 * Math.max(0, -outward) * blend,
      THREE.MathUtils.lerp(p.getZ(i) + front * fold, -0.008 + front * 0.106, blend),
    )
  }
  return geometry
}

function torsoGeometry() {
  const body = sectionGeometry([
    [0.899, 0.17, 0.119, 0, -0.006], [0.912, 0.171, 0.12, 0, -0.006],
    [0.916, 0.17, 0.118, 0, -0.006], [0.974, 0.174, 0.122, 0, -0.005],
    [1.01, 0.17, 0.118, 0, -0.003], [1.093, 0.163, 0.112],
    [1.175, 0.172, 0.116, 0, -0.003], [1.283, 0.194, 0.129, 0, -0.007],
    [1.358, 0.205, 0.122, 0, -0.012], [1.407, 0.196, 0.094, 0, -0.014],
    [1.437, 0.158, 0.073, 0, -0.015], [1.469, 0.068, 0.055, 0, -0.012],
  ], 0.004)
  const p = body.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const y = p.getY(i)
    const z = p.getZ(i)
    const waist = Math.exp(-(((y - 1.015) / 0.099) ** 2))
    const underarm = Math.exp(-(((y - 1.22) / 0.07) ** 2)) * THREE.MathUtils.smoothstep(Math.abs(x), 0.08, 0.18)
    const fold = waist * (0.55 * Math.sin(102 * y + x * 27 + z * 12) + 0.36 * Math.sin(157 * y - x * 34))
      + underarm * Math.cos(128 * y - 67 * Math.abs(x))
    const drape = (0.008 * Math.cos(20 * x) + 0.04 * x) * (1 - THREE.MathUtils.smoothstep(y, 0.916, 1.11))
    p.setXYZ(i, x + 0.021 * x * fold, y - drape, z + z * 0.045 * fold)
  }
  return body
}

function stroke(points: Vec3[], radius: number) {
  const curve = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)))
  return new THREE.TubeGeometry(curve, 10, radius, 6)
}

function addShoes(side: number, x: number, z: number, shoes: Surface, soles: Surface) {
  const upper = sectionGeometry([
    [0.024, 0.051, 0.129, 0, 0.051], [0.041, 0.052, 0.128, 0, 0.051],
    [0.054, 0.051, 0.123, 0, 0.049], [0.068, 0.047, 0.103, 0, 0.032],
    [0.081, 0.043, 0.083, 0, 0.013], [0.107, 0.038, 0.064, 0, -0.003],
    [0.116, 0.034, 0.058, 0, -0.005],
  ])
  const sole = sectionGeometry([
    [0, 0.049, 0.128, 0, 0.051], [0.004, 0.054, 0.133, 0, 0.051],
    [0.01, 0.055, 0.134, 0, 0.051], [0.026, 0.055, 0.134, 0, 0.051],
    [0.031, 0.054, 0.132, 0, 0.051], [0.033, 0.05, 0.126, 0, 0.051],
  ])
  for (const part of [upper, sole]) {
    const p = part.attributes.position
    for (let i = 0; i < p.count; i++) {
      const px = p.getX(i)
      const py = p.getY(i)
      const pz = p.getZ(i)
      const toe = THREE.MathUtils.smoothstep(pz, 0.055, 0.182)
      const heel = THREE.MathUtils.smoothstep(-pz, 0.01, 0.08)
      p.setXYZ(i, px * (0.95 + 0.41 * toe + 0.4 * heel) - side * 0.008 * toe, py + 0.007 * toe ** 3, pz)
    }
  }
  const trim = [sole]
  for (let lace = 0; lace < 5; lace++) {
    const depth = 0.052 + lace * 0.011
    const height = 0.118 - lace * 0.0086
    trim.push(stroke([[-0.026, height - 0.013, depth], [0, height, depth + 0.002], [0.024, height - 0.013, depth]], 0.0022))
  }
  for (const [parts, surface] of [[[upper], shoes], [trim, soles]] as const) {
    for (const geometry of parts) {
      geometry.rotateY(side < 0 ? -0.22 : 0.31)
      geometry.translate(x, 0, z)
      surface.parts.push(geometry)
    }
  }
}

/** In elbow space +Y follows the forearm, +Z faces the palm. Distribute
 * rotation through the forearm so the wrist and hand stay continuous. */
function armGeometry(presenting: boolean) {
  const elbow = presenting ? new THREE.Vector3(0.278, 1.118, 0.015) : new THREE.Vector3(0.245, 1.117, -0.016)
  const upper = elbow.clone().sub(new THREE.Vector3(0.186, 1.39, -0.012)).normalize()
  const along = (presenting ? new THREE.Vector3(0.795, 0.026, 0.6) : new THREE.Vector3(-0.06, -1, 0.218)).normalize()
  const across = upper.clone().projectOnPlane(along).normalize()
  const normal = new THREE.Vector3().crossVectors(across, along)
  // The extracted arm has a 0.81 radian bend at the elbow.
  const bend = Math.acos(upper.dot(along)) - 0.81
  const transform = new THREE.Matrix4().makeBasis(across, along, normal).setPosition(elbow)
  const geometry = new THREE.BufferGeometry()
  const p = new THREE.Float32BufferAttribute(armAnatomy.positions, 3)
  geometry.setAttribute('position', p)
  geometry.setIndex(armAnatomy.indices)
  const point = new THREE.Vector3()
  const axisY = new THREE.Vector3(0, 1, 0)
  const axisZ = new THREE.Vector3(0, 0, 1)
  for (let i = 0; i < p.count; i++) {
    point.fromBufferAttribute(p, i)
    const forearm = THREE.MathUtils.smoothstep(point.y + 0.43 * point.x, -0.076, 0.065)
    const twist = THREE.MathUtils.smoothstep(point.y, 0.018, 0.27)
    const hand = THREE.MathUtils.smoothstep(point.y, 0.27, 0.405)
    point.x *= 1 - 0.22 * hand
    point.z -= (presenting ? 0.032 : -0.006) * hand
    // Relax the hanging fingers toward the palm.
    if (!presenting) {
      const curl = THREE.MathUtils.smoothstep(point.y, 0.366, 0.466)
      point.z += 0.022 * curl
      point.y -= 0.021 * curl
    }
    point.applyAxisAngle(axisY, (presenting ? -1.42 : -0.63) * twist)
    point.applyAxisAngle(axisZ, -bend * (1 - forearm))
    point.multiplyScalar(1.055 - 0.105 * forearm).applyMatrix4(transform)
    p.setXYZ(i, point.x, point.y, point.z)
  }
  if (!presenting) {
    geometry.scale(-1, 1, 1)
    const indices = geometry.index!
    for (let i = 0; i < indices.count; i += 3) {
      const first = indices.getX(i)
      indices.setX(i, indices.getX(i + 2))
      indices.setX(i + 2, first)
    }
  }
  return geometry
}

function sleeveGeometry(side: number) {
  const tilt = side > 0 ? 0.335 : 0.214
  const sleeve = sectionGeometry([
    [1.193, 0.058, 0.061], [1.194, 0.062, 0.066],
    [1.209, 0.062, 0.066], [1.213, 0.061, 0.065],
    [1.273, 0.064, 0.068], [1.35, 0.067, 0.077],
    [1.397, 0.061, 0.07], [1.424, 0.043, 0.052], [1.437, 0.006, 0.008],
  ], 0.0026)
  const p = sleeve.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const y = p.getY(i)
    const top = THREE.MathUtils.smoothstep(y, 1.315, 1.44)
    const center = 0.186 + (1.39 - y) * tilt - 0.014 * top
    const front = side > 0 ? (1.39 - y) * 0.09 : -0.007
    p.setXYZ(i, side * center + x, y + x * side * THREE.MathUtils.lerp(tilt, -0.24, top), p.getZ(i) - 0.013 + front)
  }
  return sleeve
}

function combine({ parts, name, ...material }: Surface) {
  // The shirt, shoes and corneas already share vertices around each ring.
  const weld = name !== 't-shirt' && name !== 'sneakers' && name !== 'eyes'

  for (const surface of parts) {
    if (!surface.index) surface.setIndex(Array.from({ length: surface.attributes.position.count }, (_, i) => i))
    surface.deleteAttribute('uv')
    surface.deleteAttribute('normal')
    if (!surface.hasAttribute('color')) {
      const colors = new Float32Array(surface.attributes.position.count * 3).fill(1)
      surface.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    }
  }
  const batch = mergeGeometries(parts)!
  parts.forEach((part) => part.dispose())
  const geometry = weld ? mergeVertices(batch, 0.00001) : batch
  if (weld) batch.dispose()
  return { name, ...material, geometry }
}

export function personGeometry() {
  const { skin, hair, frames, eyes } = personHead()
  const shirt: Surface = { name: 't-shirt', color: '#323a40', roughness: 0.98, parts: [] }
  const trousers: Surface = { name: 'trousers', color: '#252b36', roughness: 0.97, parts: [] }
  const shoes: Surface = { name: 'sneakers', color: '#b9bec1', roughness: 0.86, parts: [] }
  const soles: Surface = { name: 'soles-and-laces', color: '#e8e7e2', roughness: 0.92, parts: [] }
  shirt.parts.push(torsoGeometry(), sectionGeometry([
    [1.46, 0.078, 0.061, 0, -0.012], [1.466, 0.077, 0.061, 0, -0.012],
    [1.474, 0.06, 0.052, 0, -0.012], [1.473, 0.05, 0.045, 0, -0.012],
  ]), sleeveGeometry(-1), sleeveGeometry(1))
  skin.parts.push(armGeometry(true), armGeometry(false))
  for (const side of [-1, 1]) {
    const x = side > 0 ? 0.139 : -0.106
    const z = side > 0 ? -0.043 : 0.046
    trousers.parts.push(trouserGeometry(side, x, z))
    addShoes(side, x, z, shoes, soles)
  }
  const result = [skin, shirt, trousers, hair, shoes, soles, frames, eyes].map(combine)
  // Shift weight over the nearer foot and counterbalance with the shoulders.
  for (const { geometry } of result) {
    const vertices = geometry.attributes.position
    for (let i = 0; i < vertices.count; i++) {
      const y = vertices.getY(i)
      const x = vertices.getX(i)
      const weight = THREE.MathUtils.smoothstep(y, 0.1, 0.91)
      const shoulders = THREE.MathUtils.smoothstep(y, 0.85, 1.365)
      vertices.setX(i, x - 0.029 * weight + 0.025 * shoulders)
      vertices.setY(i, y + 0.044 * x * shoulders)
    }
    geometry.computeVertexNormals()
  }
  // Keep the hairstyle included in the advertised standing height.
  const bounds = new THREE.Box3()
  result.forEach(({ geometry }) => { geometry.computeBoundingBox(); bounds.union(geometry.boundingBox!) })
  const heightScale = PERSON_HEIGHT / bounds.max.y
  result.forEach(({ geometry }) => {
    geometry.scale(heightScale, heightScale, heightScale)
    geometry.rotateY(0.26)
    geometry.computeBoundingSphere()
  })
  return result
}
