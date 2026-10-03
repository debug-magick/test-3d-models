import { useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { useDispose } from './resources'
import { PERSON_HEIGHT } from './scaleReference'
import headAnatomy from '../assets/scale-person/head.json'
import handAnatomy from '../assets/scale-person/hand.json'

type Vec3 = [number, number, number]
type Ring = [height: number, halfWidth: number, halfDepth: number, centerX?: number, centerZ?: number]
type Surface = { name: string; color: string; roughness: number; parts: THREE.BufferGeometry[] }

/** Loft fitted clothing and anatomical sections, with subtle cloth folds. */
function sectionGeometry(rings: Ring[], folds = 0, face = false, capped = true) {
  const shape = new THREE.CatmullRomCurve3(rings.map(([y, x, z]) => new THREE.Vector3(x, y, z)))
  const centers = new THREE.CatmullRomCurve3(rings.map(([, , , x = 0, z = 0]) => new THREE.Vector3(x, 0, z)))
  const rows = 64
  const columns = 48
  const positions: number[] = []
  const indices: number[] = []
  for (let row = 0; row <= rows; row++) {
    const t = row / rows
    const radius = shape.getPoint(t)
    const center = centers.getPoint(t)
    for (let column = 0; column <= columns; column++) {
      const angle = (column / columns) * Math.PI * 2
      const wave = folds * Math.sin(Math.PI * t) * (
        Math.sin(angle * 7 + t * 16) * 0.45 + Math.sin(angle * 11 - t * 23) * 0.25
      )
      const sin = Math.sin(angle)
      const front = face && sin > 0 ? Math.pow(sin, 0.65) : sin
      positions.push(center.x + Math.cos(angle) * (radius.x + wave), radius.y, center.z + front * (radius.z + wave))
      if (row < rows && column < columns) {
        const a = row * (columns + 1) + column
        const b = a + columns + 1
        indices.push(a, b, a + 1, b, b + 1, a + 1)
      }
    }
  }
  for (const top of capped ? [false, true] : []) {
    const ring = rings[top ? rings.length - 1 : 0]
    const center = positions.length / 3
    positions.push(ring[3] ?? 0, ring[0], ring[4] ?? 0)
    const offset = top ? rows * (columns + 1) : 0
    for (let column = 0; column < columns; column++) {
      indices.push(center, offset + column + (top ? 1 : 0), offset + column + (top ? 0 : 1))
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

/** Continuous tapered limbs avoid separate ball-shaped elbow and knee joints. */
function limbGeometry(points: Vec3[], radii: number[], folds = 0, segments = 40) {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)))
  const columns = 20
  const geometry = new THREE.TubeGeometry(curve, segments, 1, columns, false)
  const positions = geometry.attributes.position
  for (let row = 0; row <= segments; row++) {
    const t = row / segments
    const center = curve.getPointAt(t)
    const segment = Math.min(radii.length - 2, Math.floor(t * (radii.length - 1)))
    const radius = THREE.MathUtils.lerp(radii[segment], radii[segment + 1], t * (radii.length - 1) - segment)
    for (let column = 0; column <= columns; column++) {
      const index = row * (columns + 1) + column
      const angle = column / columns * Math.PI * 2
      const ripple = folds * Math.sin(Math.PI * t) * Math.sin(t * 35 + angle * 3)
      positions.setXYZ(index,
        center.x + (positions.getX(index) - center.x) * (radius + ripple),
        center.y + (positions.getY(index) - center.y) * (radius + ripple),
        center.z + (positions.getZ(index) - center.z) * (radius + ripple),
      )
    }
  }
  geometry.computeVertexNormals()
  return geometry
}

/** Two trouser legs meet along a saddle-shaped crotch and one continuous waist. */
function trouserGeometry(side: number) {
  const x = side * 0.091
  const z = side < 0 ? 0.035 : -0.025
  const profiles: [number, number, number][] = [
    [0.151, 0.034, 0.033], [0.19, 0.036, 0.037],
    [0.33, 0.045, 0.046], [0.44, 0.049, 0.05],
    [0.53, 0.051, 0.052], [0.685, 0.069, 0.073],
    [0.858, 0.077, 0.087], [0.976, 0.075, 0.092],
  ]
  const rings: Ring[] = profiles.map(([y, width, depth]) => {
    // Align hip, knee and ankle without an extra forward kink at the kneecap.
    const t = THREE.MathUtils.clamp((y - 0.151) / (0.858 - 0.151), 0, 1)
    return [y, width, depth,
      THREE.MathUtils.lerp(x + side * 0.019, x * 0.84, t),
      THREE.MathUtils.lerp(z, -0.008, t),
    ]
  })
  const geometry = sectionGeometry(rings, 0.001, false, false)
  const positions = geometry.attributes.position
  for (let i = 0; i < positions.count; i++) {
    const y = positions.getY(i)
    if (y <= 0.685) continue
    const angle = (i % 49) / 48 * Math.PI * 2
    const outward = side * Math.cos(angle)
    const blend = THREE.MathUtils.smoothstep(y, 0.685, 0.976)
    // The inner halves of both top rings share exactly the same seam.
    const topX = side * Math.max(0, outward) * 0.148
    const topY = 0.976 - 0.15 * Math.max(0, -outward)
    const topZ = -0.008 + Math.sin(angle) * 0.1
    positions.setXYZ(i,
      THREE.MathUtils.lerp(positions.getX(i), topX, blend),
      y - (0.976 - topY) * blend,
      THREE.MathUtils.lerp(positions.getZ(i), topZ, blend),
    )
  }
  geometry.computeVertexNormals()
  return geometry
}

/** Soft stubble is part of the skin surface, so the jaw has no raised beard rim. */
function addStubble(geometry: THREE.BufferGeometry) {
  const positions = geometry.attributes.position
  const colors: number[] = []
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i)
    const y = positions.getY(i)
    const z = positions.getZ(i)
    const side = THREE.MathUtils.smoothstep(Math.abs(x), 0.046, 0.075)
    const upper = 1.541 + side * 0.06
    const beard = (1 - THREE.MathUtils.smoothstep(y, upper - 0.008, upper + 0.006))
      * THREE.MathUtils.smoothstep(z, -0.035, 0.008)
      * THREE.MathUtils.smoothstep(y, 1.498, 1.516)
    const grain = 0.9 + 0.1 * Math.sin(x * 2400 + y * 1700) ** 2
    const shade = 1 - beard * 0.65 * grain
    colors.push(shade, shade, shade)
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  return geometry
}

function ellipsoid(position: Vec3, scale: Vec3) {
  const geometry = new THREE.SphereGeometry(1, 32, 24)
  geometry.scale(...scale)
  geometry.translate(...position)
  return geometry
}

function stroke(points: Vec3[], radius: number) {
  return limbGeometry(points, [radius, radius], 0, 16)
}

function anatomyGeometry(data: { positions: number[]; indices: number[] }) {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(data.positions, 3))
  geometry.setIndex(data.indices)
  geometry.computeVertexNormals()
  return geometry
}

/** Keep the sculpted face, ears, eyelids and lips on a single anatomical surface. */
function headGeometry() {
  const geometry = anatomyGeometry(headAnatomy)
  const positions = geometry.attributes.position
  for (let i = 0; i < positions.count; i++) {
    const y = positions.getY(i)
    if (y >= 1.565) continue
    // Fit the lower neck inside the crew neck. Keep the source mesh's height
    // ordering intact; compressing a short band had folded it onto itself.
    const angle = Math.atan2(positions.getZ(i) + 0.025, positions.getX(i))
    // Keep the chin's projection, but blend the nape over a longer distance
    // so it cannot form a ridge immediately above the collar.
    const front = THREE.MathUtils.smoothstep(positions.getZ(i), 0.015, 0.065)
    const blend = THREE.MathUtils.lerp(
      THREE.MathUtils.smoothstep(y, 1.49, 1.565),
      THREE.MathUtils.smoothstep(y, 1.49, 1.512),
      front,
    )
    const width = 0.047 + (y - 1.48) * 0.1
    const depth = 0.041 + (y - 1.48) * 0.23
    positions.setX(i, THREE.MathUtils.lerp(Math.cos(angle) * width, positions.getX(i), blend))
    positions.setZ(i, THREE.MathUtils.lerp(-0.014 + Math.sin(angle) * depth, positions.getZ(i), blend))
  }
  geometry.computeVertexNormals()
  return addStubble(geometry)
}

/** Pose all head details together while the base stays seated inside the collar. */
function poseHead(geometry: THREE.BufferGeometry) {
  const positions = geometry.attributes.position
  const rotation = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.04, -0.1, 0.025))
  const pivot = new THREE.Vector3(0, 1.51, 0)
  const point = new THREE.Vector3()
  const turned = new THREE.Vector3()
  for (let i = 0; i < positions.count; i++) {
    point.fromBufferAttribute(positions, i)
    const blend = THREE.MathUtils.smoothstep(point.y, 1.52, 1.56)
    turned.copy(point).sub(pivot).applyMatrix4(rotation).add(pivot)
    point.lerp(turned, blend)
    // A uniform offset preserves the neck topology and the head proportions.
    point.y -= 0.03
    positions.setXYZ(i, point.x, point.y, point.z)
  }
  geometry.computeVertexNormals()
}

/** Use the anatomical knuckles, palm and fingernails in both relaxed hands. */
function hand(wrist: Vec3, direction: Vec3, across: Vec3, presenting: boolean) {
  const along = new THREE.Vector3(...direction).normalize()
  const width = new THREE.Vector3(...across).projectOnPlane(along).normalize()
  const normal = new THREE.Vector3().crossVectors(width, along).normalize()
  const transform = new THREE.Matrix4().makeBasis(width, along, normal).setPosition(...wrist)
  const geometry = anatomyGeometry(handAnatomy)
  geometry.scale(presenting ? 0.85 : -0.66, 0.85, presenting ? 0.7 : 0.85)
  if (!presenting) {
    const indices = geometry.index!
    for (let i = 0; i < indices.count; i += 3) {
      const a = indices.getX(i)
      indices.setX(i, indices.getX(i + 2))
      indices.setX(i + 2, a)
    }
  }
  geometry.computeVertexNormals()
  return [ellipsoid([0, -0.003, 0], [0.022, 0.019, 0.016]).applyMatrix4(transform), geometry.applyMatrix4(transform)]
}

/** Clip a short swept hairstyle directly from the skull, with a tapered nape. */
function hairGeometry() {
  const positions: number[] = []
  const colors: number[] = []
  const source = headAnatomy.positions
  const hairline = (p: THREE.Vector3) => {
    const front = THREE.MathUtils.clamp((p.z - 0.005) / 0.09, 0, 1)
    const back = THREE.MathUtils.clamp((-p.z - 0.015) / 0.08, 0, 1)
    return 1.635 + front * (0.046 + p.x * 0.12) - back * 0.047
  }
  for (let i = 0; i < headAnatomy.indices.length; i += 3) {
    const triangle = headAnatomy.indices.slice(i, i + 3).map(index => new THREE.Vector3().fromArray(source, index * 3))
    const polygon: THREE.Vector3[] = []
    for (let edge = 0; edge < 3; edge++) {
      const a = triangle[edge]
      const b = triangle[(edge + 1) % 3]
      const da = a.y - hairline(a)
      const db = b.y - hairline(b)
      if (da >= 0) polygon.push(a.clone())
      if ((da >= 0) !== (db >= 0)) polygon.push(a.clone().lerp(b, da / (da - db)))
    }
    for (let j = 1; j + 1 < polygon.length; j++) {
      for (const p of [polygon[0], polygon[j], polygon[j + 1]]) {
        const crown = THREE.MathUtils.smoothstep(p.y, 1.665, 1.733)
        const edgeBlend = THREE.MathUtils.smoothstep(p.y - hairline(p), 0, 0.024)
        const strand = Math.sin(p.x * 420 + p.z * 270 + p.y * 80)
        positions.push(
          p.x * (1.012 + 0.02 * edgeBlend) - crown * 0.007,
          p.y + crown * (0.014 + 0.002 * strand),
          p.z * (1.012 + 0.017 * edgeBlend) + crown * 0.004,
        )
        const shade = 0.9 + 0.09 * strand + (1 - edgeBlend) * 0.16
        colors.push(shade, shade, shade)
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  return geometry
}

function glassesRim(side: number) {
  const shape = new THREE.Shape()
  shape.moveTo(-0.023, 0.013)
  shape.quadraticCurveTo(0, 0.017, 0.024, 0.012)
  shape.lineTo(0.021, -0.01)
  shape.quadraticCurveTo(0.016, -0.018, -0.015, -0.015)
  shape.quadraticCurveTo(-0.024, -0.013, -0.023, 0.013)
  const points = shape.getPoints(12).map((point) => new THREE.Vector3(point.x + side * 0.033, point.y + 1.624, 0.113 - side * point.x * 0.18))
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), 56, 0.0026, 8, true)
}

function combine(parts: THREE.BufferGeometry[]) {
  const surfaces = parts.map((part) => {
    const surface = part.index ? part.toNonIndexed() : part
    surface.deleteAttribute('uv')
    if (!surface.hasAttribute('color')) {
      const colors = new Float32Array(surface.attributes.position.count * 3).fill(1)
      surface.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    }
    if (surface !== part) part.dispose()
    return surface
  })
  const geometry = mergeGeometries(surfaces)!
  surfaces.forEach((surface) => surface.dispose())
  geometry.deleteAttribute('normal')
  const indexed = mergeVertices(geometry, 0.00001)
  geometry.dispose()
  indexed.computeVertexNormals()
  return indexed
}

/** A clothed adult scale reference, with the appearance and pose of the supplied examples. */
export function ScalePerson({ position }: { position: Vec3 }) {
  const surfaces = useMemo(() => {
    const skin: Surface = { name: 'skin', color: '#c18b73', roughness: 0.82, parts: [] }
    const shirt: Surface = { name: 't-shirt', color: '#191d1e', roughness: 0.98, parts: [] }
    const trousers: Surface = { name: 'trousers', color: '#202123', roughness: 0.97, parts: [] }
    const hair: Surface = { name: 'hair', color: '#201b18', roughness: 0.95, parts: [hairGeometry()] }
    const shoes: Surface = { name: 'sneakers', color: '#e4e5e2', roughness: 0.86, parts: [] }
    const soles: Surface = { name: 'soles-and-laces', color: '#f3f2ec', roughness: 0.92, parts: [] }
    const frames: Surface = { name: 'glasses', color: '#151514', roughness: 0.38, parts: [] }
    const eyes: Surface = { name: 'eyes', color: '#a8a394', roughness: 0.48, parts: [] }

    skin.parts.push(headGeometry())
    for (const side of [-1, 1]) {
      eyes.parts.push(ellipsoid([side * 0.0293, 1.624, 0.091], [0.0115, 0.008, 0.008]))
      frames.parts.push(ellipsoid([side * 0.0293, 1.624, 0.0985], [0.0037, 0.0037, 0.0012]))
      hair.parts.push(stroke([[side * 0.016, 1.646, 0.099], [side * 0.034, 1.648, 0.099], [side * 0.05, 1.643, 0.093]], 0.0028))
      frames.parts.push(glassesRim(side))
      frames.parts.push(stroke([[side * 0.056, 1.63, 0.109], [side * 0.079, 1.624, 0.042], [side * 0.078, 1.611, 0.006]], 0.0025))
    }
    frames.parts.push(stroke([[-0.011, 1.628, 0.113], [0, 1.633, 0.117], [0.011, 1.628, 0.113]], 0.0026))

    for (const surface of [skin, hair, frames, eyes]) {
      surface.parts.forEach(poseHead)
    }

    shirt.parts.push(sectionGeometry([
      [0.919, 0.16, 0.108, 0, -0.004], [0.952, 0.161, 0.11, 0, -0.004],
      [1.02, 0.16, 0.109], [1.12, 0.159, 0.106], [1.235, 0.168, 0.11],
      [1.335, 0.185, 0.104, 0, -0.008], [1.389, 0.181, 0.087, 0, -0.01],
      [1.42, 0.137, 0.068, 0, -0.012], [1.45, 0.053, 0.045, 0, -0.013],
    ], 0.003))
    // Slightly raised seams at the crew neck and lower hem.
    shirt.parts.push(sectionGeometry([[1.444, 0.056, 0.047, 0, -0.013], [1.452, 0.055, 0.047, 0, -0.013]]))
    shirt.parts.push(sectionGeometry([[0.919, 0.1605, 0.109, 0, -0.004], [0.926, 0.162, 0.11, 0, -0.004]], 0.001))
    shirt.parts.push(
      limbGeometry([[-0.142, 1.355, -0.006], [-0.19, 1.34, -0.004], [-0.247, 1.257, 0.014]], [0.062, 0.058, 0.055], 0.0006),
      limbGeometry([[0.142, 1.355, -0.009], [0.19, 1.34, -0.007], [0.232, 1.26, 0.001]], [0.062, 0.058, 0.053], 0.0006),
    )
    skin.parts.push(
      limbGeometry([[-0.243, 1.269, 0.011], [-0.278, 1.198, 0.024], [-0.311, 1.165, 0.047], [-0.383, 1.183, 0.11], [-0.449, 1.234, 0.172]], [0.043, 0.042, 0.04, 0.035, 0.021]),
      limbGeometry([[0.23, 1.28, 0], [0.257, 1.143, 0.014], [0.27, 1.032, 0.033], [0.262, 0.916, 0.061]], [0.046, 0.037, 0.036, 0.024]),
      ...hand([-0.449, 1.234, 0.172], [-0.69, 0.65, 0.29], [0, 0, -1], true),
      ...hand([0.262, 0.916, 0.061], [-0.12, -0.99, 0.03], [-0.35, 0, -0.94], false),
    )

    for (const side of [-1, 1]) {
      const x = side * 0.091
      const z = side < 0 ? 0.035 : -0.025
      trousers.parts.push(trouserGeometry(side))
      skin.parts.push(limbGeometry([[x + side * 0.019, 0.074, z], [x + side * 0.019, 0.17, z]], [0.028, 0.028]))
      // Low-top sneakers: shaped heel, toe box, layered sole, tongue and laces.
      const shoeParts: THREE.BufferGeometry[] = [sectionGeometry([
        [0.021, 0.047, 0.121, 0, 0.036], [0.044, 0.049, 0.119, 0, 0.035],
        [0.069, 0.045, 0.111, 0, 0.03], [0.09, 0.037, 0.065, 0, 0.002],
        [0.099, 0.029, 0.04, 0, -0.014],
      ])]
      const soleParts: THREE.BufferGeometry[] = [sectionGeometry([
        [0, 0.045, 0.116, 0, 0.036], [0.008, 0.05, 0.122, 0, 0.036],
        [0.022, 0.05, 0.122, 0, 0.036], [0.028, 0.047, 0.119, 0, 0.036],
      ])]
      shoeParts.push(ellipsoid([0, 0.084, 0.022], [0.027, 0.017, 0.049]))
      for (let lace = 0; lace < 5; lace++) {
        const laceZ = 0.013 + lace * 0.011
        const laceY = 0.1 - lace * 0.0045
        soleParts.push(stroke([[-0.024, laceY - 0.004, laceZ], [0, laceY, laceZ + 0.004], [0.024, laceY - 0.004, laceZ]], 0.0015))
      }
      shoeParts.push(stroke([[-0.036, 0.047, 0.081], [0, 0.062, 0.098], [0.036, 0.047, 0.081]], 0.0015))
      for (const [parts, surface] of [[shoeParts, shoes], [soleParts, soles]] as const) {
        for (const geometry of parts) {
          geometry.rotateY(side * 0.11)
          geometry.translate(x + side * 0.019, 0, z)
          surface.parts.push(geometry)
        }
      }
    }
    const result = [skin, shirt, trousers, hair, shoes, soles, frames, eyes].map(({ parts, ...material }) => ({ ...material, geometry: combine(parts) }))
    for (const { geometry } of result) {
      const vertices = geometry.attributes.position
      for (let i = 0; i < vertices.count; i++) {
        vertices.setX(i, vertices.getX(i) + 0.018 * THREE.MathUtils.smoothstep(vertices.getY(i), 0.8, 1.4))
      }
      geometry.computeVertexNormals()
    }
    // Keep the hairstyle included in the advertised standing height.
    const bounds = new THREE.Box3()
    result.forEach(({ geometry }) => { geometry.computeBoundingBox(); bounds.union(geometry.boundingBox!) })
    const heightScale = PERSON_HEIGHT / bounds.max.y
    result.forEach(({ geometry }) => {
      geometry.scale(heightScale, heightScale, heightScale)
      geometry.computeBoundingBox()
      geometry.computeBoundingSphere()
    })
    return result
  }, [])
  const geometries = useMemo(() => surfaces.map(({ geometry }) => geometry), [surfaces])
  useDispose(geometries)
  return (
    <group name="scale-person" position={position} rotation={[0, 0.12, 0]}>
      {surfaces.map(({ name, geometry, color, roughness }) => (
        <mesh key={name} name={`person-${name}`} geometry={geometry} castShadow receiveShadow>
          <meshStandardMaterial color={color} roughness={roughness} metalness={0} vertexColors />
        </mesh>
      ))}
    </group>
  )
}
