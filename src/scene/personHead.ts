import * as THREE from 'three'
import headAnatomy from '../assets/scale-person/head.json' with { type: 'json' }

const { smoothstep, lerp } = THREE.MathUtils

// Work in the original head coordinates until the face, hair and glasses are fitted.
function faceGeometry() {
  const geometry = new THREE.BufferGeometry()
  const positions = new THREE.Float32BufferAttribute(headAnatomy.positions, 3)
  geometry.setAttribute('position', positions)
  geometry.setIndex(headAnatomy.indices)
  const colors: number[] = []
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i)
    const y = positions.getY(i)
    const z = positions.getZ(i)
    const ax = Math.abs(x)
    const front = smoothstep(z, 0.05, 0.08)
    const region = (cx: number, cy: number, width: number, height: number) =>
      front * Math.exp(-(((ax - cx) / width) ** 2 + ((y - cy) / height) ** 2))

    // Relax the corners of the mouth and lift the cheeks with them.
    const smile = region(0.027, 1.554, 0.014, 0.021)
    const cheek = region(0.039, 1.588, 0.023, 0.018)
    positions.setXYZ(i,
      x * (1 + 0.1 * smile),
      y + 0.0061 * smile + 0.003 * cheek + 0.001 * region(0, 1.554, 0.008, 0.009),
      z - 0.001 * smile + 0.0018 * cheek - 0.002 * region(0, 1.555, 0.018, 0.016),
    )

    const eye = region(0.031, 1.624, 0.021, 0.012)
    const upperLid = region(0.031, 1.626, 0.016, 0.002)
    const lips = region(0, 1.554, 0.022, 0.009)
    const mouth = region(0, 1.554, 0.024, 0.0022)
    const nostril = region(0.01, 1.578, 0.005, 0.004)
    const ear = smoothstep(ax, 0.066, 0.079)
    const beard = smoothstep(z, -0.024, 0.04) * smoothstep(y, 1.493, 1.515)
      * (1 - smoothstep(y - 0.037 * smoothstep(ax, 0.028, 0.069), 1.515, 1.558))
    const shade = 1 - 0.16 * eye - 0.45 * upperLid - 0.51 * mouth - 0.4 * nostril - 0.36 * beard
    const warmth = 0.15 * cheek + 0.18 * ear + 0.54 * lips
    colors.push(shade * (1 - 0.22 * lips), shade * (1 - warmth), shade * (1 - 0.77 * warmth))
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  return geometry
}

/** The upper and lower lids of the source mesh occlude the iris. Each ring
 * follows the cornea so the pupil stays seated even in profile. */
function eyeGeometry(side: number) {
  const geometry = new THREE.BufferGeometry()
  const positions: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  const rings = [
    [0, '#151111'], [0.0016, '#161111'], [0.0024, '#161111'], [0.0027, '#63412d'],
    [0.0045, '#483126'], [0.0053, '#241c1a'], [0.0057, '#221c1b'],
    [0.0061, '#c2b9ae'], [0.009, '#b8aaa1'], [0.013, '#826658'],
  ] as const
  const steps = 32
  for (const [row, [radius, color]] of rings.entries()) {
    const tint = new THREE.Color(color)
    const depth = Math.sqrt(0.0135 ** 2 - radius ** 2)
    for (let column = 0; column < (row ? steps : 1); column++) {
      const angle = 2 * Math.PI * column / steps
      const x = radius * Math.cos(angle)
      const y = radius * Math.sin(angle)
      const shade = 1 - 0.48 * smoothstep(y, 0.001, 0.006)
      // A soft key-light reflection across both corneas, under the upper lid.
      const glint = 0.58 * (1 - smoothstep(Math.hypot(x - 0.0012, y - 0.0012), 0, 0.00095))
      positions.push(x, y, depth)
      colors.push(tint.r * shade + glint, tint.g * shade + glint, tint.b * shade + glint)
      if (!row) continue
      const a = 1 + (row - 1) * steps + column
      const b = 1 + (row - 1) * steps + (column + 1) % steps
      if (row === 1) indices.push(0, a, b)
      else indices.push(a - steps, a, b, a - steps, b, b - steps)
    }
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  return geometry.rotateY(0.064 + side * 0.009).translate(side * 0.0306, 1.6229, 0.073)
}

function eyebrow(side: number) {
  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(side * 0.013, 1.642, 0.0979),
    new THREE.Vector3(side * 0.028, 1.644, 0.0957),
    new THREE.Vector3(side * 0.041, 1.643, 0.0907),
    new THREE.Vector3(side * 0.048, 1.639, 0.0854),
    new THREE.Vector3(side * 0.054, 1.635, 0.077),
  ])
  const geometry = new THREE.TubeGeometry(path, 20, 1, 8)
  const p = geometry.attributes.position
  for (let row = 0; row <= 20; row++) {
    const t = row / 20
    const center = path.getPointAt(t)
    const radius = 0.00016 + 0.0024 * (0.3 + 0.7 * smoothstep(t, 0, 0.13)) * (1 - smoothstep(t, 0.38, 1))
    for (let i = row * 9; i < row * 9 + 9; i++) {
      const point = new THREE.Vector3().fromBufferAttribute(p, i).sub(center).multiplyScalar(radius)
      p.setXYZ(i, center.x + point.x, center.y + point.y, center.z + 0.63 * point.z)
    }
  }
  return geometry
}

function glasses() {
  const bridge = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.01, 1.627, 0.105),
    new THREE.Vector3(0, 1.631, 0.106),
    new THREE.Vector3(0.01, 1.627, 0.105),
  ])
  const parts: THREE.BufferGeometry[] = [new THREE.TubeGeometry(bridge, 12, 0.00165, 8)]
  for (const side of [-1, 1]) {
    // Smooth closed contour with a flatter brow and rounded lower corners.
    const rim = new THREE.CatmullRomCurve3([
      [0.009, 1.63], [0.014, 1.635], [0.035, 1.637], [0.055, 1.635],
      [0.059, 1.63], [0.055, 1.612], [0.047, 1.607], [0.033, 1.606],
      [0.017, 1.609], [0.011, 1.617],
    ].map(([x, y]) => new THREE.Vector3(side * x, y, 0.107 - x * 0.18)), true)
    const temple = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.058, 1.631, 0.0965),
      new THREE.Vector3(side * 0.064, 1.632, 0.093),
      new THREE.Vector3(side * 0.072, 1.632, 0.043),
      new THREE.Vector3(side * 0.073, 1.627, 0),
      new THREE.Vector3(side * 0.074, 1.606, -0.022),
    ])
    const pad = new THREE.SphereGeometry(1, 12, 8).scale(0.0016, 0.0048, 0.007)
    pad.rotateZ(side * 0.32).translate(side * 0.0094, 1.623, 0.097)
    parts.push(pad, new THREE.TubeGeometry(rim, 56, 0.00145, 8, true), new THREE.TubeGeometry(temple, 24, 0.00165, 8))
  }
  return parts
}

/** Clip a short swept hairstyle directly from the skull, with a tapered nape. */
function hairGeometry() {
  const positions: number[] = []
  const colors: number[] = []
  const hairline = (p: THREE.Vector3) => {
    const fringe = smoothstep(p.z, 0.036, 0.076)
    const nape = 1 - smoothstep(p.z, -0.084, -0.021)
    const temple = smoothstep(p.z, 0.006, 0.019) * (1 - smoothstep(p.z, 0.02, 0.046))
    return 1.635 + fringe * (0.05 + 0.003 * Math.sin(p.x * 84 + 0.7)) - nape * 0.059 - 0.024 * temple
  }
  // The scalp has much larger triangles than the face. Refine them locally
  // before clipping so the fringe can turn smoothly around the temples.
  function addTriangle(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, level: number) {
    if (level > 0) {
      const ab = a.clone().lerp(b, 0.5)
      const bc = b.clone().lerp(c, 0.5)
      const ca = c.clone().lerp(a, 0.5)
      addTriangle(a, ab, ca, level - 1)
      addTriangle(ab, b, bc, level - 1)
      addTriangle(ca, bc, c, level - 1)
      addTriangle(ab, bc, ca, level - 1)
      return
    }
    const triangle = [a, b, c]
    const polygon: THREE.Vector3[] = []
    for (let edge = 0; edge < 3; edge++) {
      const a = triangle[edge]
      const b = triangle[(edge + 1) % 3]
      const da = a.y - hairline(a)
      const db = b.y - hairline(b)
      if (da >= 0) polygon.push(a)
      if ((da >= 0) !== (db >= 0)) polygon.push(a.clone().lerp(b, da / (da - db)))
    }
    for (let j = 1; j + 1 < polygon.length; j++) {
      for (const p of [polygon[0], polygon[j], polygon[j + 1]]) {
        const crown = smoothstep(p.y, 1.635, 1.728)
        const edge = smoothstep(p.y - hairline(p), 0.001, 0.018)
        const sweep = edge * smoothstep(p.z, -0.07, 0.082)
        const flow = p.x + 0.72 * p.z - 1.9 * (p.y - 1.703)
        const strand = Math.sin(flow * 323) * 0.6 + Math.sin(flow * 697) * 0.4
        const part = Math.exp(-(((p.x - 0.033 + 0.28 * (p.y - 1.685)) / 0.006) ** 2))
        const lift = crown * edge * (0.009 + 0.012 * sweep + 0.0014 * strand - 0.005 * part)
        positions.push(
          p.x * (0.996 + 0.071 * edge) - 0.65 * lift,
          p.y + lift,
          p.z * (0.996 + 0.039 * edge) + sweep * 0.009,
        )
        const shade = 0.9 + 0.2 * strand + 0.36 * crown + (1 - edge) * 0.36 - 0.42 * part
        colors.push(shade, shade, shade)
      }
    }
  }
  const { indices, positions: source } = headAnatomy
  const vertex = (i: number) => new THREE.Vector3().fromArray(source, 3 * indices[i])
  for (let i = 0; i < indices.length; i += 3) {
    if (source[3 * indices[i] + 1] < 1.55) continue
    const a = vertex(i)
    const b = vertex(i + 1)
    const c = vertex(i + 2)
    if (Math.max(a.y - hairline(a), b.y - hairline(b), c.y - hairline(c)) < -0.01) continue
    addTriangle(a, b, c, 2)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  return geometry
}

export function personHead() {
  const skin = { name: 'skin', color: '#b67f63', roughness: 0.79, parts: [faceGeometry()] }
  // A dark backing for the narrow opening between the sculpted lips.
  const mouth = new THREE.SphereGeometry(1, 16, 8).scale(0.024, 0.007, 0.006).translate(0, 1.556, 0.079)
  mouth.setAttribute('color', new THREE.BufferAttribute(new Float32Array(mouth.attributes.position.count * 3).fill(0.07), 3))
  skin.parts.push(mouth)
  const hair = { name: 'hair', color: '#30231d', roughness: 0.81, parts: [hairGeometry(), eyebrow(-1), eyebrow(1)] }
  const frames = { name: 'glasses', color: '#2c2521', roughness: 0.34, parts: glasses() }
  const eyes = { name: 'eyes', color: '#ffffff', roughness: 0.26, parts: [eyeGeometry(-1), eyeGeometry(1)] }

  // Blend the turn through the neck, leaving the cut edge behind the collar.
  const pivot = new THREE.Vector3(0, 1.59, 0)
  const turn = new THREE.Euler(0.018, 0.285, -0.085)
  const point = new THREE.Vector3()
  const rotated = new THREE.Vector3()
  for (const part of [...skin.parts, ...hair.parts, ...frames.parts, ...eyes.parts]) {
    const p = part.attributes.position
    for (let i = 0; i < p.count; i++) {
      point.fromBufferAttribute(p, i)
      const { x, y, z } = point
      if (y < 1.565) {
        const angle = Math.atan2(z + 0.025, x)
        const blend = smoothstep(y, 1.489, lerp(1.565, 1.51, smoothstep(z, 0.015, 0.065)))
        point.x = lerp(Math.cos(angle) * (0.047 + (y - 1.48) * 0.1), x, blend)
        point.z = lerp(-0.014 + Math.sin(angle) * (0.041 + (y - 1.48) * 0.23), z, blend)
        point.y -= 0.047 * (1 - smoothstep(y, 1.472, 1.514))
      }
      rotated.copy(point).sub(pivot).applyEuler(turn).add(pivot)
      const weight = smoothstep(y, 1.48, 1.55)
      point.lerp(rotated, weight)
      p.setXYZ(i, point.x, point.y - 0.009 * weight, point.z + 0.018 * weight)
    }
  }
  return { skin, hair, frames, eyes }
}
