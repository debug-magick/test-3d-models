// Exports the tent-display pieces of this demo as GLB files for the Packeze scene-model library,
// with a manifest carrying each model's catalogue name, title and stage placement (metres, degrees).
//
// Usage: node scripts/export-scene-models.mjs [--out <dir>] [--only name,name]
//
// The printed artwork is drawn on a 2D canvas exactly as the demo draws it, so the models are built and exported inside
// headless Chrome (CHROME_BIN, default google-chrome-stable); Node only serves this repo to it and writes what comes back.

import * as THREE from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { BUILDER_CANOPY, canopySides, WALL_INSET, wallSize } from '../src/scene/canopyOptions.ts'
import { canopyFrame, LEG_INSET, wallFittings } from '../src/scene/canopyFrame.ts'
import { panelBinding, panelCloth, roofCloth } from '../src/scene/canopyFabric.ts'
import { flagCloth, flagStand } from '../src/scene/flagGeometry.ts'
import { skirtCloth, tableDetails } from '../src/scene/tableGeometry.ts'
import { bannerCloth, bannerStand, BANNER_WIDTH, BANNER_HEIGHT } from '../src/scene/bannerGeometry.ts'
import { FLAG_REFERENCE_HEIGHT, FLAG_SAIL_WIDTHS, FLAG_SIZES, SAIL_GROUND_CLEARANCE, SAIL_HEIGHT, TABLE_SIZES, TENT_SIZES } from '../src/scene/sizes.ts'
import { makeBrandTexture, makeRoofTexture, NAVY } from '../src/scene/print.ts'
import { clothGrid, Details } from '../src/scene/details.ts'

const FT = 0.3048
const TENT_DEPTH = TENT_SIZES['10x10'].d

// Mirrors the demo's FabricMaterial; its bump-mapped weave has no glTF equivalent and is left out.
const fabric = (options) => {
  const material = new THREE.MeshPhysicalMaterial({ roughness: 0.82, metalness: 0, sheen: 0.18, sheenColor: new THREE.Color('#36547c'), sheenRoughness: 0.8, ...options })
  // three renders sheenColor × sheen, but glTF keeps only the colour and GLTFLoader reads sheen back as 1, so the strength is folded into the colour.
  material.sheenColor.multiplyScalar(material.sheen)
  material.sheen = 1
  return material
}
const plainFabric = fabric({ color: NAVY, vertexColors: true })
const unprintedSkirt = fabric({ color: NAVY, side: THREE.DoubleSide, vertexColors: true })

const mesh = (geometry, material, { position = [0, 0, 0], rotation = [0, 0, 0] } = {}) => {
  const object = new THREE.Mesh(geometry, material)
  object.position.set(...position)
  object.rotation.set(...rotation)
  return object
}

const group = (children, { position = [0, 0, 0], rotation = [0, 0, 0], scale = 1 } = {}) => {
  const object = new THREE.Group()
  object.position.set(...position)
  object.rotation.set(...rotation)
  object.scale.setScalar(scale)
  object.add(...children)
  return object
}

let logoImage
const jpeg = (texture) => {
  texture.userData.mimeType = 'image/jpeg'
  return texture
}

const printCache = new Map()
const cached = (key, create) => {
  if (!printCache.has(key)) printCache.set(key, create())
  return printCache.get(key)
}

const brandMaterial = (aspect, { vertical = false, side = THREE.FrontSide, ...options } = {}) => {
  const textureKey = `brand:${aspect.toFixed(3)}:${vertical}`
  const texture = cached(textureKey, () => jpeg(makeBrandTexture(aspect, vertical)))
  return cached(`${textureKey}:${side}:${JSON.stringify(options)}`, () => fabric({ map: texture, vertexColors: true, side, ...options }))
}

const roofMaterial = (bottom, top, slope) =>
  cached(`roof:${bottom}:${top}:${slope}`, () => {
    const map = jpeg(makeRoofTexture(logoImage, bottom, top, slope, 'lockup'))
    return fabric({ map, vertexColors: true })
  })

const mirrorU = (geometry) => {
  const uv = geometry.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i))
  uv.needsUpdate = true
  return geometry
}

// glTF has no back-side materials, so the reverse of a printed surface is its own mesh with flipped winding and normals.
const reverseFaces = (geometry, { mirror = false } = {}) => {
  const back = geometry.clone()
  const index = back.index.array
  for (let i = 0; i < index.length; i += 3) {
    const swap = index[i + 1]
    index[i + 1] = index[i + 2]
    index[i + 2] = swap
  }
  back.index.needsUpdate = true
  const normals = back.attributes.normal
  for (let i = 0; i < normals.count; i++) normals.setXYZ(i, -normals.getX(i), -normals.getY(i), -normals.getZ(i))
  return mirror ? mirrorU(back) : back
}

const twoFaced = (geometry, front, back, { mirrorBack = false, ...transform } = {}) =>
  group([mesh(geometry, front), mesh(reverseFaces(geometry, { mirror: mirrorBack }), back)], transform)

function fabricPanel(width, height, valance, position) {
  const print = brandMaterial(width / height)
  const cloth = twoFaced(panelCloth(width, height, valance), print, valance ? plainFabric : print, { mirrorBack: !valance })
  return group([cloth, panelBinding(width, height, valance)], { position })
}

function buildCanopy(size, { centerLegs }) {
  const { eave, valance, rise } = BUILDER_CANOPY
  const { w: width, d: depth } = TENT_SIZES[size]
  const frame = canopyFrame(width, depth, BUILDER_CANOPY, centerLegs)
  // Equal sides share their mesh buffers and materials in the GLB.
  const panels = new Map()
  const sides = canopySides(width, depth).map(({ span, top, distance, rotation }) => {
    if (panels.has(span)) return group([panels.get(span).clone()], { rotation: [0, rotation, 0] })
    const roof = twoFaced(
      roofCloth(span, top, depth / 2, rise),
      roofMaterial(span, top, Math.hypot(depth / 2, rise)),
      plainFabric,
      { position: [0, eave, distance - depth / 2] },
    )
    const band = fabricPanel(span, valance, true, [0, eave - valance / 2, distance])
    const panel = group([roof, band])
    panels.set(span, panel)
    return group([panel], { rotation: [0, rotation, 0] })
  })
  return group([frame, ...sides])
}

function buildWall({ span, mode }) {
  const { width, height } = wallSize(span, BUILDER_CANOPY.eave, mode)
  return group([
    fabricPanel(width, height, false, [0, height / 2, 0]),
    wallFittings(width, height, mode === 'half'),
  ], { position: [0, WALL_INSET, 0] })
}

function buildFlag({ shape, size, orientation = 1 }) {
  const geometry = flagCloth(shape, orientation).deleteAttribute('windAnchor')
  if (orientation < 0) mirrorU(geometry)
  const print = brandMaterial(FLAG_SAIL_WIDTHS[shape] / SAIL_HEIGHT, { vertical: true, roughness: 0.88, sheen: 0.45 })
  const sail = twoFaced(geometry, print, print, { mirrorBack: true, position: [0, SAIL_GROUND_CLEARANCE, 0] })
  return group([flagStand(shape, orientation), sail], { scale: FLAG_SIZES[size].h / FLAG_REFERENCE_HEIGHT })
}

function buildTableCover(size) {
  const { w: width, d: depth, h: height } = TABLE_SIZES[size]
  const print = brandMaterial(width / height, { side: THREE.DoubleSide })
  const front = skirtCloth(width, depth, height)
  const side = skirtCloth(depth, width, height)
  const top = new RoundedBoxGeometry(width, 0.026, depth, 3, 0.012)
  return group([
    tableDetails(width, depth, height),
    mesh(top, fabric({ color: NAVY }), { position: [0, height - 0.013, 0] }),
    mesh(front, print),
    mesh(front, unprintedSkirt, { rotation: [0, Math.PI, 0] }),
    mesh(side, unprintedSkirt, { rotation: [0, Math.PI / 2, 0] }),
    mesh(side, unprintedSkirt, { rotation: [0, -Math.PI / 2, 0] }),
  ])
}

function buildRollUpBanner() {
  const print = brandMaterial(BANNER_WIDTH / BANNER_HEIGHT, { vertical: true, roughness: 0.76, sheen: 0.1 })
  return group([bannerStand(), twoFaced(bannerCloth(), print, print, { mirrorBack: true })])
}

// The remaining pieces belong to the standalone GLB catalog.
function buildXBanner({ width, height }) {
  const parts = new Details()
  const lift = 0.08
  const centre = lift + height / 2
  const hub = [0, centre, -0.145]
  parts.rod('graphite', [0, centre, -0.18], [0, centre, -0.105], 0.047, 20)
  parts.rod('steel', [0, centre, -0.184], [0, centre, -0.1], 0.011, 6)
  parts.rod('graphite', [0, centre, -0.17], [0, 0.014, -0.52], 0.013)
  parts.box('rubber', [0.038, 0.035, 0.062], [0, 0.0175, -0.52], 0.008)
  for (const sign of [-1, 1]) {
    const x = sign * (width / 2 - 0.025)
    for (const y of [lift + 0.025, lift + height - 0.025]) {
      const lower = y < centre
      const end = [x, y, -0.029]
      const along = (t) => hub.map((c, i) => THREE.MathUtils.lerp(c, end[i], t))
      parts.rod('graphite', hub, end, lower ? 0.011 : 0.008, 10, lower ? 0.011 : 0.005)
      parts.rod('rubber', hub, along(0.13), 0.015)
      parts.rod('steel', along(0.115), along(0.14), 0.016)
      parts.rod('rubber', along(0.94), end, 0.013)
      parts.add('aluminum', new THREE.TorusGeometry(0.011, 0.003, 8, 20).translate(x, y, 0.003))
      parts.rod('graphite', end, [x, y, 0.009], 0.0075)
      parts.rod('rubber', [x, y, 0.009], [x, y, 0.015], 0.01)
      if (lower) {
        const foot = [x + sign * 0.022, 0.013, -0.012]
        parts.rod('graphite', end, foot, 0.011)
        parts.box('rubber', [0.039, 0.026, 0.058], foot, 0.006)
      }
    }
  }
  const cloth = clothGrid(32, 54, (u, v) => {
    const edge = Math.min(u, 1 - u) * width
    const end = Math.min(v, 1 - v) * height
    const sag = Math.sin(Math.PI * u) * Math.sin(Math.PI * v)
    const pleat = Math.exp(-7 * (edge + end)) * Math.sin(55 * (end - edge))
    return {
      point: [width * (u - 0.5), lift + v * height, 0.022 * sag + 0.005 * pleat],
      shade: Math.min(edge, end) < 0.01 ? 0.68 : 1,
    }
  })
  const print = brandMaterial(width / height, { vertical: true, roughness: 0.76, sheen: 0.1 })
  return group([parts.build('X-frame and corner eyelets'), twoFaced(cloth, print, print, { mirrorBack: true })])
}

// Both pouches sit inside the walls, with a webbing loop around the post.
// Use one shared set of meshes for every leg so extra bags cost only transforms.
function buildSandbags(count) {
  const { w, d } = TENT_SIZES[count === 6 ? '10x20' : '10x10']
  const leg = w / 2 - LEG_INSET
  const columns = count === 6 ? [-leg, 0, leg] : [-leg, leg]
  const parts = new Details()
  for (const side of [-1, 1]) {
    const x = side * 0.074
    const rounded = new RoundedBoxGeometry(0.138, 0.31, 0.17, 4, 0.048)
    const bag = mergeVertices(rounded.deleteAttribute('normal').deleteAttribute('uv'))
    const positions = bag.attributes.position
    for (let i = 0; i < positions.count; i++) {
      const a = positions.getX(i)
      const b = positions.getY(i)
      const c = positions.getZ(i)
      const fold = Math.sin(61 * a + 8 * b) * (b + 0.155) * 0.31
      positions.setXYZ(i, a * (0.91 - b * 0.49), b, c * (0.92 - b * 0.75 + fold))
    }
    bag.computeVertexNormals()
    parts.add('canvas', bag.translate(x, 0.155, 0.132))
    parts.box('webbing', [0.084, 0.013, 0.024], [x, 0.31, 0.132], 0.004)
    parts.rod('steel', [x - 0.038, 0.317, 0.132], [x + 0.038, 0.317, 0.132], 0.002, 8)
    parts.box('graphite', [0.021, 0.005, 0.01], [x + side * 0.024, 0.32, 0.132], 0.002)
    parts.cord('webbing', [
      [x, 0.008, 0.087], [x, 0.013, 0.193], [x, 0.055, 0.22],
      [x, 0.164, 0.21], [x, 0.27, 0.202], [x, 0.306, 0.167], [x, 0.31, 0.136],
    ], 0.0035, 28)
  }
  parts.cord('webbing', [
    [-0.059, 0.3, 0.132], [-0.048, 0.357, 0.132], [0.048, 0.357, 0.132], [0.059, 0.3, 0.132],
  ], 0.01, 20)
  parts.rod('rubber', [-0.034, 0.362, 0.132], [0.034, 0.362, 0.132], 0.014)
  const pouches = parts.build('Zipped ballast pouches')
  pouches.position.z = 0.035
  const loops = new Details()
  for (const y of [0.175, 0.265]) {
    loops.box('webbing', [0.044, 0.034, 0.006], [0, y, -0.02], 0.002)
    for (const side of [-1, 1]) {
      loops.box('webbing', [0.006, 0.034, 0.145], [side * 0.046, y, 0.045], 0.002, side * 0.36)
    }
  }
  const saddle = group([pouches, loops.build('Weight straps')])
  return group(columns.flatMap(x => [-1, 1].map(sign => {
    const pair = saddle.clone()
    pair.position.set(x, 0, sign * (d / 2 - LEG_INSET))
    // At corners, turn the weight diagonally into the booth so both walls clear it.
    pair.rotation.y = Math.atan2(-Math.sign(x), -sign)
    return pair
  })))
}

function buildWheelBag(length) {
  const parts = new Details()
  const half = length / 2
  const axle = half - 0.1
  parts.add('canvas', new RoundedBoxGeometry(0.32, 0.3, length, 4, 0.06).translate(0, 0.19, 0))
  parts.box('graphite', [0.293, 0.034, 0.19], [0, 0.049, axle - 0.017], 0.013)
  parts.rod('steel', [-0.19, 0.061, axle], [0.19, 0.061, axle], 0.011)
  parts.box('webbing', [0.026, 0.006, length - 0.13], [0, 0.34, 0], 0.002)
  parts.box('steel', [0.005, 0.003, length - 0.15], [0, 0.344, 0])
  for (const sign of [-1, 1]) {
    const wheel = (x) => [sign * x, 0.061, axle]
    parts.rod('rubber', wheel(0.154), wheel(0.19), 0.061, 28)
    parts.rod('graphite', wheel(0.188), wheel(0.193), 0.041, 24)
    parts.rod('steel', wheel(0.193), wheel(0.197), 0.013, 6)
    parts.box('rubber', [0.058, 0.055, 0.086], [sign * 0.101, 0.0275, -half + 0.121], 0.009)
    parts.cord('webbing', [
      [sign * 0.157, 0.13, -half + 0.058], [sign * 0.162, 0.13, 0],
      [sign * 0.157, 0.13, half - 0.058],
    ], 0.004, 12)
    // Carry straps wrap around the body and continue up into a pair of padded grips.
    for (const end of [-1, 1]) {
      const z = end * 0.205
      const shoulder = new THREE.Shape()
      shoulder.moveTo(0.157, 0.28)
      shoulder.absarc(0.1, 0.28, 0.057, 0, Math.PI / 2)
      shoulder.lineTo(0.1, 0.347)
      shoulder.absarc(0.1, 0.28, 0.067, Math.PI / 2, 0, true)
      shoulder.closePath()
      const strap = new THREE.ExtrudeGeometry(shoulder, { depth: 0.042, bevelEnabled: false, curveSegments: 6 })
      if (sign < 0) strap.rotateY(Math.PI)
      parts.add('webbing', strap.translate(0, 0, z - sign * 0.021))
      parts.box('webbing', [0.01, 0.19, 0.042], [sign * 0.162, 0.185, z])
      parts.beam('webbing', [sign * 0.102, 0.343, z], [sign * 0.047, 0.42, end * 0.094], 0.01, 0.037)
      parts.box('graphite', [0.017, 0.056, 0.052], [sign * 0.162, 0.232, z], 0.005)
    }
    parts.rod('rubber', [sign * 0.047, 0.42, -0.102], [sign * 0.047, 0.42, 0.102], 0.019)
    parts.box('webbing', [0.033, 0.012, 0.08], [sign * 0.089, 0.19, -half - 0.023], 0.004)
    const slider = sign * 0.014
    parts.box('steel', [0.015, 0.01, 0.025], [0, 0.348, slider], 0.003)
    parts.add('steel', new THREE.TorusGeometry(0.011, 0.002, 6, 14).rotateX(Math.PI / 2).translate(0, 0.35, slider * 2.45))
  }
  parts.rod('rubber', [-0.108, 0.19, -half - 0.055], [0.108, 0.19, -half - 0.055], 0.017)
  return parts.build('Padded wheeled tent case')
}

function buildRopeKit() {
  const parts = new Details()
  const turns = 5
  const steps = turns * 48
  const coil = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i * Math.PI / 24
    const radius = 0.147 + 0.005 * Math.sin(t * 3) + 0.002 * Math.sin(t / turns)
    return [radius * Math.cos(t), 0.008 + 0.016 * i / 48, radius * Math.sin(t) * 0.88]
  })
  parts.cord('rope', coil, 0.008)
  for (const i of [0, steps]) {
    const [x, y, z] = coil[i]
    parts.rod('graphite', [x, y, z - 0.01], [x, y, z + 0.01], 0.008)
  }
  for (const side of [-1, 1]) {
    const z = side * 0.129
    for (const x of [-0.005, 0.005]) {
      parts.cord('webbing', [
        [x, 0.021, z + 0.018], [x, 0.087, z + 0.018], [x, 0.095, z],
        [x, 0.087, z - 0.018], [x, 0.018, z - 0.018], [x, 0.004, z], [x, 0.021, z + 0.018],
      ], 0.0036, 24)
    }
  }
  for (let i = 0; i < 4; i++) {
    const z = -0.108 + i * 0.063
    const along = (x) => [x, 0.005, z]
    parts.rod('steel', along(0.189), along(0.226), 0.0004, 10, 0.005)
    parts.rod('steel', along(0.226), along(0.48), 0.005)
    parts.cord('steel', [along(0.48), [0.498, 0.005, z + 0.012], [0.493, 0.005, z + 0.032], [0.467, 0.005, z + 0.042]], 0.005, 18)
    parts.rod('graphite', [0.47, 0.005, z + 0.041], [0.461, 0.005, z + 0.044], 0.005)
  }
  return parts.build('Bound guy line and four hooked pegs')
}

const round = (value) => Math.round(value * 1000) / 1000
const place = (xMeters, zMeters, rotationDegrees = 0) => ({ xMeters: round(xMeters), zMeters: round(zMeters), rotationDegrees })
const ORIGIN = place(0, 0)
const MOUNTING = { ROOFED: 'ROOFED', MOUNTED: 'MOUNTED', FREESTANDING: 'FREESTANDING' }

// Every placement is relative to a tent standing at the origin with its open front towards +z. Pieces shared
// by all three tents sit inside or in front of the 10 ft deep footprint so they fit every width.
const BACK_WALL = place(0, -(TENT_DEPTH / 2 - WALL_INSET), 180)
// A sidewall model is ONE wall with its outer face towards +z. `side` is +1 for the tent's right end, -1 for its left.
export const sideWall = (size, side) => place(side * (TENT_SIZES[size].w / 2 - WALL_INSET), 0, side > 0 ? 90 : 270)
const FRONT_LEFT_FLAG = place(-1.15, TENT_DEPTH / 2 + 0.6)
const INSIDE_RIGHT_BANNER = place(0.95, 0.15)
const INSIDE_LEFT_X_BANNER = place(-0.95, 0.15)
const FRONT_RIGHT_KIT = place(1.9, 2.1)
const besideTent = (size) => place(TENT_SIZES[size].w / 2 + 0.6, 0)
const tableInsideFront = (size) => place(0, TENT_DEPTH / 2 - TABLE_SIZES[size].d / 2 - 0.18)

const FLAG_CATALOG = [
  { key: 'feather', shape: 'feather', label: 'Feather', sizes: ['7ft', '10ft', '14ft'] },
  { key: 'teardrop', shape: 'teardrop', label: 'Teardrop', sizes: ['6ft', '10ft', '12ft'] },
  { key: 'block', shape: 'rectangle', label: 'Block', sizes: ['7ft', '10ft', '14ft'] },
]

export const MODELS = [
  ...['10x10', '10x15', '10x20'].map((size) => ({
    name: `tent-canopy-${size}`,
    title: `Canopy tent ${size.replace('x', '×')} ft`,
    mounting: MOUNTING.ROOFED,
    placement: ORIGIN,
    build: () => buildCanopy(size, { centerLegs: size === '10x20' }),
  })),
  ...[
    ['10ft', '10x10'],
    ['15ft', '10x15'],
    ['20ft', '10x20'],
  ].flatMap(([label, size]) =>
    ['half', 'full'].map((mode) => ({
      name: `tent-backwall-${label}-${mode}`,
      title: `Backwall ${label} · ${mode} wall`,
      mounting: MOUNTING.MOUNTED,
      placement: BACK_WALL,
      build: () => buildWall({ span: TENT_SIZES[size].w, mode }),
    })),
  ),
  ...['half', 'full'].map((mode) => ({
    name: `tent-sidewalls-10ft-${mode}`,
    title: `Sidewall 10 ft · ${mode} wall (single wall)`,
    mounting: MOUNTING.MOUNTED,
    placement: sideWall('10x10', 1),
    build: () => buildWall({ span: TENT_DEPTH, mode }),
  })),
  ...FLAG_CATALOG.flatMap(({ key, shape, label, sizes }) =>
    sizes.map((size) => ({
      name: `flag-${key}-${size}`,
      title: `${label} flag ${size}`,
      mounting: MOUNTING.FREESTANDING,
      placement: FRONT_LEFT_FLAG,
      build: () => buildFlag({ shape, size, orientation: -1 }),
    })),
  ),
  ...['4ft', '6ft', '8ft'].map((size) => ({
    name: `table-cover-${size}`,
    title: `Table cover ${size}`,
    mounting: MOUNTING.FREESTANDING,
    placement: tableInsideFront(size),
    build: () => buildTableCover(size),
  })),
  { name: 'retractable-banner', title: 'Retractable banner', mounting: MOUNTING.FREESTANDING, placement: INSIDE_RIGHT_BANNER, build: buildRollUpBanner },
  ...[
    { slug: '2ft', width: 2 * FT, height: 5.25 * FT, title: 'X-banner 2 × 5.25 ft' },
    { slug: '26ft', width: 2.6 * FT, height: 6 * FT, title: 'X-banner 2.6 × 6 ft' },
  ].map(({ slug, width, height, title }) => ({
    name: `x-banner-${slug}`,
    title,
    mounting: MOUNTING.FREESTANDING,
    placement: INSIDE_LEFT_X_BANNER,
    build: () => buildXBanner({ width, height }),
  })),
  ...[4, 6].map((count) => ({
    name: `sandbags-${count}`,
    title: `Sandbags · ${count} pcs (${count === 6 ? '10×20' : '10×10'} legs)`,
    mounting: MOUNTING.MOUNTED,
    placement: ORIGIN,
    build: () => buildSandbags(count),
  })),
  ...[
    ['10x10', 1.6],
    ['10x15', 1.75],
    ['10x20', 1.9],
  ].map(([size, length]) => ({
    name: `wheel-bag-${size}`,
    title: `Wheel bag ${size.replace('x', '×')} ft`,
    mounting: MOUNTING.FREESTANDING,
    placement: besideTent(size),
    build: () => buildWheelBag(length),
  })),
  { name: 'rope-ground-spikes', title: 'Rope & ground spikes kit', mounting: MOUNTING.FREESTANDING, placement: FRONT_RIGHT_KIT, build: buildRopeKit },
]

// ---- browser side: build and export each model, handing the bytes to `deliver` ----

export async function exportModels({ logo, only, deliver }) {
  logoImage = logo
  const exporter = new GLTFExporter()
  for (const model of MODELS) {
    if (only && !only.includes(model.name)) continue
    const object = model.build()
    object.name = model.name
    // Weld duplicate face vertices in the static hardware batches. UV seams
    // on printable cloth and full-resolution normals remain unchanged.
    const welded = new Map()
    object.traverse((part) => {
      if (!part.isMesh || part.geometry.hasAttribute('uv')) return
      const source = part.geometry
      if (!welded.has(source)) welded.set(source, mergeVertices(source, 1e-6))
      part.geometry = welded.get(source)
    })
    const buffer = await exporter.parseAsync(object, { binary: true })
    const size = new THREE.Box3().setFromObject(object, true).getSize(new THREE.Vector3())
    await deliver(`${model.name}.glb`, buffer, `${(buffer.byteLength / 1024).toFixed(0).padStart(5)} KB  ${size.x.toFixed(2)} × ${size.y.toFixed(2)} × ${size.z.toFixed(2)} m`)
  }
}

// ---- node side: serve this repo to headless Chrome and write what the page sends back ----

const LOGO_PATH = '/src/assets/packeze-favicon.webp'
const MODULE_PATH = '/scripts/export-scene-models.mjs'
const CONTENT_TYPES = { '.ts': 'text/javascript', '.js': 'text/javascript', '.mjs': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.html': 'text/html' }

const exportPage = (only) => `<!doctype html><meta charset="utf-8" />
<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<script type="module">
const report = (path, body) => fetch(path, { method: 'POST', body })
try {
  const { exportModels } = await import('${MODULE_PATH}')
  const logo = new Image()
  logo.src = '${LOGO_PATH}'
  await logo.decode()
  await exportModels({
    logo,
    only: ${JSON.stringify(only ?? null)},
    deliver: async (file, buffer, summary) => {
      const response = await report('/__out/' + file + '?summary=' + encodeURIComponent(summary), buffer)
      if (!response.ok) throw new Error('writing ' + file + ' failed')
    },
  })
  await report('/__done', '')
} catch (error) {
  await report('/__error', String(error?.stack ?? error))
}
</script>`

async function main() {
  const { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = await import('node:fs')
  const { stripTypeScriptTypes } = await import('node:module')
  const { createServer } = await import('node:http')
  const { tmpdir } = await import('node:os')
  const { dirname, extname, join, resolve, sep } = await import('node:path')
  const { fileURLToPath } = await import('node:url')
  const { spawn } = await import('node:child_process')

  const readOption = (flag) => {
    const index = process.argv.indexOf(flag)
    return index === -1 ? undefined : process.argv[index + 1]
  }
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
  const outDir = resolve(readOption('--out') ?? join(root, 'dist/scene-models'))
  const only = readOption('--only')?.split(',')
  mkdirSync(outDir, { recursive: true })

  const manifest = MODELS.map((model) => ({ name: model.name, title: model.title, file: `${model.name}.glb`, mounting: model.mounting, placement: model.placement }))
  const unknown = (only ?? []).filter((name) => !manifest.some((model) => model.name === name))
  if (unknown.length) throw new Error(`unknown model(s): ${unknown.join(', ')}`)

  const readBody = (request) =>
    new Promise((settle, fail) => {
      const chunks = []
      request.on('data', (chunk) => chunks.push(chunk))
      request.on('end', () => settle(Buffer.concat(chunks)))
      request.on('error', fail)
    })

  let finish
  const finished = new Promise((settle, fail) => {
    finish = { settle, fail }
  })

  const server = createServer(async (request, response) => {
    const url = new URL(request.url, 'http://localhost')
    try {
      if (request.method === 'POST') {
        const body = await readBody(request)
        if (url.pathname === '/__done') finish.settle()
        else if (url.pathname === '/__error') finish.fail(new Error(`export failed in the browser:\n${body}`))
        else if (url.pathname.startsWith('/__out/')) {
          const file = decodeURIComponent(url.pathname.slice('/__out/'.length))
          if (!manifest.some((model) => model.file === file)) throw new Error(`unexpected file ${file}`)
          writeFileSync(join(outDir, file), body)
          console.log(`${file.padEnd(32)} ${url.searchParams.get('summary')}`)
        }
        response.end()
        return
      }
      if (url.pathname === '/__export.html') {
        response.setHeader('content-type', 'text/html')
        response.end(exportPage(only))
        return
      }
      const path = resolve(root, `.${decodeURIComponent(url.pathname)}`)
      if (!path.startsWith(root + sep)) throw new Error('outside the repository')
      response.setHeader('content-type', CONTENT_TYPES[extname(path)] ?? 'application/octet-stream')
      response.end(extname(path) === '.ts' ? stripTypeScriptTypes(readFileSync(path, 'utf8')) : readFileSync(path))
    } catch (error) {
      response.statusCode = request.method === 'POST' ? 500 : 404
      response.end(String(error.message))
    }
  })
  await new Promise((settle) => server.listen(0, '127.0.0.1', settle))

  const profile = mkdtempSync(join(tmpdir(), 'scene-model-export-'))
  const chrome = spawn(
    process.env.CHROME_BIN ?? 'google-chrome-stable',
    ['--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-extensions', `--user-data-dir=${profile}`, `http://127.0.0.1:${server.address().port}/__export.html`],
    { stdio: 'ignore' },
  )
  chrome.on('error', (error) => finish.fail(new Error(`could not start Chrome (set CHROME_BIN): ${error.message}`)))
  chrome.on('exit', (code) => finish.fail(new Error(`Chrome exited (${code}) before the export finished`)))

  try {
    await finished
  } finally {
    chrome.removeAllListeners('exit')
    if (chrome.pid && chrome.exitCode === null && chrome.signalCode === null) {
      const stopped = new Promise((resolve) => chrome.once('exit', resolve))
      chrome.kill()
      await stopped
    }
    server.close()
    rmSync(profile, { recursive: true, force: true, maxRetries: 3 })
  }

  writeFileSync(join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
  console.log(`\nmanifest of ${manifest.length} models written to ${outDir}`)
}

if (typeof process !== 'undefined' && process.argv?.[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  await main()
}
