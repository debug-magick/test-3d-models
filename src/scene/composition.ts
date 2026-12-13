import type { ClearRect } from './Ground'
import type { Framing } from './layout'
import { BUILDER_CANOPY, type WallPanel } from './canopyOptions'
import {
  FLAG_BASE_HALF_WIDTH,
  FLAG_REFERENCE_HEIGHT,
  FLAG_SAIL_WIDTHS,
  FLAG_SIZES,
  TABLE_SIZES,
  TENT_SIZES,
  YARD_SIGN_SIZES,
  type FlagShape,
  type FlagSize,
  type TableSize,
  type TentSize,
  type YardSignSize,
} from './sizes'
import { SCENE_LIMITS, createSceneItem, getSceneItemTransform, type SceneComposition, type SceneItem, type SceneItemType } from '../sceneComposer'

/** An axis-aligned box around a piece. Pieces stand on the ground, so the bottom is always 0. */
export type Bounds = { minX: number; maxX: number; minZ: number; maxZ: number; height: number }

const FLAG_SWAY = 0.2
const BANNER_BOUNDS: Bounds = { minX: -0.47, maxX: 0.47, minZ: -0.22, maxZ: 0.22, height: 2.12 }
const PEN_BOUNDS: Bounds = { minX: -0.0725, maxX: 0.0725, minZ: -0.02, maxZ: 0.02, height: 0.03 }
const EMPTY_STAGE: Framing = { target: [0, 1, 0], radius: Math.hypot(1.5, 1, 1.5), width: 3, height: 2, depth: 3 }
const OVERLAP_MARGIN = 0.35

function box(halfWidth: number, halfDepth: number, height: number): Bounds {
  return { minX: -halfWidth, maxX: halfWidth, minZ: -halfDepth, maxZ: halfDepth, height }
}

/** The size of a piece in its own coordinates, before it is placed. */
export function getSceneItemBounds(item: SceneItem): Bounds {
  switch (item.type) {
    case 'canopy': {
      const { w, d } = TENT_SIZES[item.size]
      return box(w / 2, d / 2, BUILDER_CANOPY.eave + BUILDER_CANOPY.rise)
    }
    case 'flag': {
      const height = FLAG_SIZES[item.size].h
      const scale = height / FLAG_REFERENCE_HEIGHT
      const sail = FLAG_SAIL_WIDTHS[item.shape] * scale
      const foot = FLAG_BASE_HALF_WIDTH * scale
      const depth = Math.max(foot, FLAG_SWAY)
      return {
        minX: Math.min(-foot, item.side * sail - 0.05),
        maxX: Math.max(foot, item.side * sail + 0.05),
        minZ: -depth,
        maxZ: depth,
        height: height + 0.08,
      }
    }
    case 'table': {
      const { w, d, h } = TABLE_SIZES[item.size]
      return box(w / 2, d / 2, h)
    }
    case 'banner':
      return BANNER_BOUNDS
    case 'yard': {
      const { w, h } = YARD_SIGN_SIZES[item.size]
      return box(w / 2, 0.03, 0.3 + h)
    }
    case 'pen':
      return PEN_BOUNDS
  }
}

/** The same box in stage coordinates: turn the footprint's corners, then shift them to where the piece stands. */
export function getPlacedBounds(item: SceneItem): Bounds {
  const local = getSceneItemBounds(item)
  const {
    position: [x, , z],
    rotation,
  } = getSceneItemTransform(item)
  const cos = Math.cos(rotation)
  const sin = Math.sin(rotation)
  const corners = [
    [local.minX, local.minZ],
    [local.maxX, local.minZ],
    [local.minX, local.maxZ],
    [local.maxX, local.maxZ],
  ].map(([cornerX, cornerZ]) => [x + cornerX * cos + cornerZ * sin, z + cornerZ * cos - cornerX * sin])
  const xs = corners.map(([cornerX]) => cornerX)
  const zs = corners.map(([, cornerZ]) => cornerZ)
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs), height: local.height }
}

function overlaps(a: Bounds, b: Bounds, margin = OVERLAP_MARGIN) {
  return a.minX - margin < b.maxX && a.maxX + margin > b.minX && a.minZ - margin < b.maxZ && a.maxZ + margin > b.minZ
}

export type SceneLayout = {
  framing: Framing
  clearance: ClearRect[]
  /** Distance from the stage centre to the farthest corner, which sizes the grass disc. */
  extent: number
  footprint: { width: number; depth: number }
}

/** Shared by the camera framing, grass clearance, and the stage caption. */
export function getSceneLayout(scene: SceneComposition): SceneLayout {
  const placed = scene.items.map((item) => ({ item, bounds: getPlacedBounds(item) }))
  if (!placed.length) {
    return { framing: EMPTY_STAGE, clearance: [], extent: 3, footprint: { width: 0, depth: 0 } }
  }
  const left = Math.min(...placed.map(({ bounds }) => bounds.minX))
  const right = Math.max(...placed.map(({ bounds }) => bounds.maxX))
  const back = Math.min(...placed.map(({ bounds }) => bounds.minZ))
  const front = Math.max(...placed.map(({ bounds }) => bounds.maxZ))
  const top = Math.max(...placed.map(({ bounds }) => bounds.height))
  const width = right - left
  const depth = front - back
  return {
    framing: {
      target: [(left + right) / 2, top / 2, (back + front) / 2],
      radius: Math.hypot(width / 2, top / 2, depth / 2),
      width,
      height: top,
      depth,
    },
    // Grass may grow under an open tent, but not through table skirts, banner bases, stakes, or the pen.
    clearance: placed
      .filter(({ item }) => item.type !== 'canopy')
      .map(({ bounds }) => ({
        x: (bounds.minX + bounds.maxX) / 2,
        z: (bounds.minZ + bounds.maxZ) / 2,
        hw: (bounds.maxX - bounds.minX) / 2 + 0.08,
        hd: (bounds.maxZ - bounds.minZ) / 2 + 0.08,
      })),
    extent: Math.hypot(Math.max(-left, right), Math.max(-back, front)),
    footprint: { width, depth },
  }
}

export function sceneHasFlag(scene: SceneComposition) {
  return scene.items.some((item) => item.type === 'flag')
}

/** A stage holding only pens is framed, lit, and shadowed at desk scale, like the pen product. */
export function isHandheldScene(scene: SceneComposition) {
  return scene.items.length > 0 && scene.items.every((item) => item.type === 'pen')
}

const tenth = (value: number) => Math.round(value * 10) / 10
const roundTo = (value: number, step: number) => Math.round(value / step) * step

function fits(candidate: SceneItem, items: SceneItem[]) {
  const bounds = getPlacedBounds(candidate)
  return items.every((other) => !overlaps(bounds, getPlacedBounds(other)))
}

/** A new piece on the first free spot: the centre, then rings of increasing radius starting at the front. */
export function addSceneItem(type: SceneItemType, items: SceneItem[]): SceneItem {
  for (const radius of [0, 2.5, 4, 5.5, SCENE_LIMITS.range]) {
    const steps = radius ? 12 : 1
    for (let step = 0; step < steps; step++) {
      const angle = (step / steps) * Math.PI * 2
      const candidate = createSceneItem(type, items, { x: tenth(Math.sin(angle) * radius), z: tenth(Math.cos(angle) * radius) })
      if (fits(candidate, items)) {
        return candidate
      }
    }
  }
  return createSceneItem(type, items)
}

const RANDOM_EXTRAS: SceneItemType[] = ['flag', 'flag', 'table', 'banner', 'banner', 'yard', 'yard', 'pen']
const WALL_PANELS: WallPanel[] = ['none', 'half', 'full']

function randomOptions(item: SceneItem, pick: <T>(options: readonly T[]) => T): SceneItem {
  switch (item.type) {
    case 'canopy':
      return {
        ...item,
        size: pick(Object.keys(TENT_SIZES) as TentSize[]),
        walls: { back: pick(WALL_PANELS), left: pick(WALL_PANELS), right: pick(WALL_PANELS) },
      }
    case 'flag':
      return { ...item, shape: pick(Object.keys(FLAG_SAIL_WIDTHS) as FlagShape[]), size: pick<FlagSize>(['7ft', '10ft', '14ft']), side: pick<1 | -1>([1, -1]) }
    case 'table':
      return { ...item, size: pick(Object.keys(TABLE_SIZES) as TableSize[]) }
    case 'yard':
      return { ...item, size: pick(Object.keys(YARD_SIGN_SIZES) as YardSignSize[]), doubleSided: pick([true, false]) }
    default:
      return item
  }
}

/** Scatter a random set of pieces across the stage, rejecting any spot where two would intersect. */
export function randomizeScene(random = Math.random): SceneComposition {
  const pick = <T>(options: readonly T[]) => options[Math.floor(random() * options.length)]
  const items: SceneItem[] = []
  const count = 4 + Math.floor(random() * 4)
  const types: SceneItemType[] = ['canopy', ...Array.from({ length: count - 1 }, () => pick(RANDOM_EXTRAS))]
  for (const type of types) {
    const spread = type === 'canopy' ? 1.5 : SCENE_LIMITS.range - 1.5
    for (let attempt = 0; attempt < 40; attempt++) {
      const placement = {
        x: tenth((random() * 2 - 1) * spread),
        z: tenth((random() * 2 - 1) * spread),
        rotation: type === 'canopy' ? pick([-90, 0, 0, 90]) : roundTo((random() * 2 - 1) * 180, 15),
      }
      const candidate = randomOptions(createSceneItem(type, items, placement), pick)
      if (fits(candidate, items)) {
        items.push(candidate)
        break
      }
    }
  }
  return { items }
}
