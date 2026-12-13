import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export type Point = [number, number, number]

const finishes = {
  aluminum: { color: '#ced4da', metalness: 0.77, roughness: 0.32 },
  steel: { color: '#89929d', metalness: 0.74, roughness: 0.39 },
  graphite: { color: '#303640', metalness: 0.45, roughness: 0.42 },
  rubber: { color: '#181d24', metalness: 0.02, roughness: 0.79 },
  binding: { color: '#152e50', roughness: 0.84 },
  canvas: { color: '#293546', roughness: 0.94 },
  webbing: { color: '#111820', roughness: 0.95 },
  rope: { color: '#ddd1ac', roughness: 0.95 },
  lime: { color: '#bcd63e', roughness: 0.64 },
}
type Finish = keyof typeof finishes

/** Bake the fixed fittings of each piece down to one draw per finish. */
export class Details {
  private batches = new Map<Finish, THREE.BufferGeometry[]>()

  add(finish: Finish, part: THREE.BufferGeometry) {
    const parts = this.batches.get(finish) ?? []
    parts.push(part)
    this.batches.set(finish, parts)
  }

  box(finish: Finish, size: Point, center: Point, bevel = 0, yaw = 0) {
    const part = bevel ? new RoundedBoxGeometry(...size, 1, bevel) : new THREE.BoxGeometry(...size)
    this.add(finish, part.rotateY(yaw).translate(...center))
  }

  rod(finish: Finish, from: Point, to: Point, radius: number, sides = 12, endRadius = radius) {
    const length = new THREE.Vector3(...from).distanceTo(new THREE.Vector3(...to))
    let part: THREE.BufferGeometry = new THREE.CylinderGeometry(endRadius, radius, length, sides)
    // The flats on the hexagonal extrusions catch separate bands of light.
    if (sides === 6) {
      part = part.toNonIndexed()
      part.computeVertexNormals()
    }
    this.add(finish, between(part, from, to))
  }

  beam(finish: Finish, from: Point, to: Point, width: number, depth: number) {
    const length = new THREE.Vector3(...from).distanceTo(new THREE.Vector3(...to))
    this.add(finish, between(new THREE.BoxGeometry(width, length, depth), from, to))
  }

  cord(finish: Finish, points: Point[], radius: number, segments = points.length - 1) {
    const path = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)))
    this.add(finish, new THREE.TubeGeometry(path, segments, radius, 6))
  }

  build(name: string) {
    const group = new THREE.Group()
    group.name = name
    for (const [finish, parts] of this.batches) {
      for (const part of parts) {
        // Extrusions and rounded boxes are unindexed. Keep the shared vertices
        // of curved parts instead of expanding the entire batch to triangles.
        if (!part.index) part.setIndex(Array.from({ length: part.attributes.position.count }, (_, i) => i))
        part.deleteAttribute('uv')
      }
      const geometry = mergeGeometries(parts)
      const material = new THREE.MeshStandardMaterial(finishes[finish])
      material.name = finish
      const mesh = new THREE.Mesh(geometry, material)
      mesh.name = name + ' · ' + finish
      mesh.castShadow = true
      mesh.receiveShadow = true
      group.add(mesh)
      parts.forEach((part) => part.dispose())
    }
    return group
  }
}

function between(geometry: THREE.BufferGeometry, from: Point, to: Point) {
  const start = new THREE.Vector3(...from)
  const end = new THREE.Vector3(...to)
  const direction = end.clone().sub(start).normalize()
  const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction)
  const center = start.lerp(end, 0.5)
  return geometry.applyQuaternion(rotation).translate(center.x, center.y, center.z)
}

/** Shade folded edges in the cloth itself, so they also follow animated sails. */
export function clothGrid(widthSegments: number, heightSegments: number, sample: (u: number, v: number) => {
  point: Point
  shade: number
  uv?: [number, number]
}) {
  const geometry = new THREE.PlaneGeometry(1, 1, widthSegments, heightSegments)
  const { position, uv } = geometry.attributes
  const colors = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3)
  for (let i = 0; i < position.count; i++) {
    const result = sample(uv.getX(i), uv.getY(i))
    position.setXYZ(i, ...result.point)
    if (result.uv) uv.setXY(i, ...result.uv)
    colors.setXYZ(i, result.shade, result.shade, result.shade)
  }
  geometry.setAttribute('color', colors)
  geometry.computeVertexNormals()
  return geometry
}
