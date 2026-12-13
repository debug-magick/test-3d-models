import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { bannerCloth, bannerStand } from '../src/scene/bannerGeometry.ts'
import { roofCloth } from '../src/scene/canopyFabric.ts'
import { BUILDER_CANOPY, STANDARD_CANOPY, canopySides } from '../src/scene/canopyOptions.ts'
import { flagCloth, flagStand } from '../src/scene/flagGeometry.ts'
import { personGeometry } from '../src/scene/personGeometry.ts'
import { getScaleReferenceLayout, PERSON_HEIGHT } from '../src/scene/scaleReference.ts'
import { FLAG_BASE_HALF_WIDTH, FLAG_REFERENCE_HEIGHT, FLAG_SAIL_WIDTHS, TABLE_SIZES, TENT_SIZES } from '../src/scene/sizes.ts'
import { skirtCloth, tableDetails } from '../src/scene/tableGeometry.ts'

const near = (a, b, tolerance = 1e-5) => assert.ok(Math.abs(a - b) < tolerance, `${a} differs from ${b}`)
const point = (attribute, i) => new THREE.Vector3().fromBufferAttribute(attribute, i)

function checkPrint(geometry) {
  const { position, normal, uv, color } = geometry.attributes
  assert.ok(position.array.every(Number.isFinite))
  for (const attr of [uv, color]) {
    assert.equal(attr.count, position.count)
    assert.ok(attr.array.every(value => value >= 0 && value <= 1))
  }
  for (let i = 0; i < normal.count; i++) near(point(normal, i).length(), 1)
}

test('roof prints follow the slope and end at the correct eave and ridge', () => {
  for (const { w, d } of Object.values(TENT_SIZES)) {
    for (const { rise } of [BUILDER_CANOPY, STANDARD_CANOPY]) {
      for (const { span, top } of canopySides(w, d)) {
        const roof = roofCloth(span, top, d / 2, rise)
        checkPrint(roof)
        const { position, uv } = roof.attributes
        for (let i = 0; i < position.count; i++) {
          const { x, y, z } = point(position, i)
          near(uv.getX(i), 0.5 + x / span)
          near(uv.getY(i), 1 - z / (d / 2))
          if (uv.getY(i) === 0) near(y, 0)
          if (uv.getY(i) === 1) {
            near(y, rise)
            assert.ok(Math.abs(x) <= top / 2 + 1e-5)
          }
        }
      }
    }
  }
})

test('flag stands are grounded, fit the footprint and keep the front facing +Z when mirrored', () => {
  for (const shape of Object.keys(FLAG_SAIL_WIDTHS)) {
    for (const side of [-1, 1]) {
      const bounds = new THREE.Box3().setFromObject(flagStand(shape, side), true)
      near(bounds.min.y, 0)
      near(bounds.max.y, FLAG_REFERENCE_HEIGHT, 0.003)
      assert.ok(Math.max(-bounds.min.z, bounds.max.z) <= FLAG_BASE_HALF_WIDTH)
      const sail = flagCloth(shape, side)
      checkPrint(sail)
      const { position, normal, windAnchor } = sail.attributes
      for (let i = 0; i < position.count; i++) {
        assert.ok(normal.getZ(i) > 0)
        if (position.getX(i) === 0) near(position.getZ(i), 0)
        if (windAnchor.getX(i) === 0) near(position.getZ(i), 0)
      }
    }
  }
})

test('roll-up sheet meets the slot and top clamp and stays inside the stand footprint', () => {
  const stand = new THREE.Box3().setFromObject(bannerStand(), true)
  near(stand.min.y, 0)
  assert.ok(stand.max.x <= 0.47 && stand.max.z <= 0.22 && stand.max.y <= 2.12)
  const sheet = bannerCloth()
  checkPrint(sheet)
  const { position, uv } = sheet.attributes
  for (let i = 0; i < position.count; i++) {
    if (uv.getY(i) === 0 || uv.getY(i) === 1) {
      near(position.getZ(i), 0)
      near(position.getY(i), uv.getY(i) === 0 ? 0.1 : 2.1)
    }
  }
})

for (const { label, w, d, h } of Object.values(TABLE_SIZES)) {
  test(`${label} table legs remain inside both curved skirts`, () => {
    const cloth = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })
    const front = new THREE.Mesh(skirtCloth(w, d, h), cloth)
    const right = new THREE.Mesh(skirtCloth(d, w, h), cloth)
    right.rotation.y = Math.PI / 2
    right.updateMatrixWorld()
    checkPrint(front.geometry)
    checkPrint(right.geometry)
    const ray = new THREE.Raycaster()
    const frame = tableDetails(w, d, h)
    for (const [panel, axis] of [[front, 'z'], [right, 'x']]) {
      const direction = new THREE.Vector3()
      direction[axis] = 1
      let hits = 0
      for (const { geometry, material } of frame.children) {
        if (material.name === 'binding') continue
        // Test the actual edges of the tubes, including points between their ends.
        const { position } = geometry.attributes
        const indices = geometry.index.array
        for (let i = 0; i < indices.length; i++) {
          const start = point(position, indices[i])
          const end = point(position, indices[i % 3 === 2 ? i - 2 : i + 1])
          const steps = Math.max(1, Math.ceil(start.distanceTo(end) / 0.02))
          for (let step = 0; step < steps; step++) {
            const sample = start.clone().lerp(end, step / steps)
            if (sample[axis] <= 0) continue
            const origin = sample.clone()
            origin[axis] = 0
            ray.set(origin, direction)
            const [hit] = ray.intersectObject(panel, false)
            if (!hit) continue // below the arch
            assert.ok(hit.distance > sample[axis] + 0.005, `${material.name} near ${sample.toArray()} violates 5 mm clearance on ${axis}`)
            hits++
          }
        }
      }
      assert.ok(hits > 100)
    }
  })
}

test('the scale figure stands at 1.75 m and stays clear of the product', () => {
  const product = { target: [0.2, 0.38, -0.5], width: 1.83, height: 0.76, depth: 0.76 }
  const { position, clearance } = getScaleReferenceLayout(product)
  const surfaces = personGeometry()
  const bounds = new THREE.Box3()
  for (const { geometry } of surfaces) {
    bounds.union(geometry.boundingBox)
    for (const attribute of Object.values(geometry.attributes)) assert.ok(attribute.array.every(Number.isFinite))
  }
  near(bounds.min.y, 0)
  near(bounds.max.y, PERSON_HEIGHT)
  near(PERSON_HEIGHT, 1.75)
  bounds.translate(new THREE.Vector3(...position))
  assert.ok(bounds.max.x < product.target[0] - product.width / 2)
  assert.ok(bounds.min.x >= clearance.x - clearance.hw && bounds.max.x <= clearance.x + clearance.hw)
  assert.ok(bounds.min.z >= clearance.z - clearance.hd && bounds.max.z <= clearance.z + clearance.hd)
})

test('the only open skin edges are hidden inside the sleeves and collar', () => {
  const surfaces = personGeometry()
  const { index, attributes } = surfaces.find(surface => surface.name === 'skin').geometry
  const shirt = new THREE.Mesh(surfaces.find(surface => surface.name === 't-shirt').geometry,
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))
  const edges = new Map()
  for (let i = 0; i < index.count; i++) {
    const a = index.getX(i)
    const b = index.getX(i % 3 === 2 ? i - 2 : i + 1)
    const key = Math.min(a, b) * attributes.position.count + Math.max(a, b)
    if (edges.has(key)) edges.delete(key)
    else edges.set(key, [a, b])
  }
  const ray = new THREE.Raycaster()
  for (const vertex of new Set([...edges.values()].flat())) {
    const origin = point(attributes.position, vertex)
    for (const direction of [1, -1]) {
      ray.set(origin, new THREE.Vector3(0, 0, direction))
      assert.ok(ray.intersectObject(shirt, false).length, `Exposed cut at ${origin.toArray()}`)
    }
  }
})
