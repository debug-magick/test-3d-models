import {
  FLAG_REFERENCE_HEIGHT,
  FLAG_SAIL_WIDTHS,
  FLAG_SIZES,
  SAIL_HEIGHT,
  SAIL_GROUND_CLEARANCE,
  TABLE_SIZES,
  TENT_SIZES,
  YARD_SIGN_SIZES,
  type FlagShape,
  type FlagSize,
  type TentSize,
  type YardSignSize,
} from './sizes'
import type { ProductConfiguration } from '../products'
import { getEventDisplayLayout, getPremiumKitLayout, getTentBuilderLayout } from './layout'
import { BUILDER_CANOPY, STANDARD_CANOPY, WALL_INSET, getWallPanels, wallSize, type CanopyProfile, type TentWalls } from './canopyOptions'
import { getSceneItemLabel, getSceneItemTransform, type SceneItem } from '../sceneComposer'

export type { ModelKey } from '../products'
type Vec3 = [number, number, number]
export type PrintableFace = {
  id: string
  objectId: string
  label: string
  group: string
  target: Vec3
  direction: Vec3
  width: number
  height: number
  depth: number
  maxDistance?: number
}
export type FaceFocus = { face: PrintableFace; request: number }

/** A surface in its product's own coordinates, before the product is placed on the stage. */
export type LocalFace = {
  name: string
  label: string
  group?: string
  target: Vec3
  direction: Vec3
  width: number
  height: number
  depth?: number
  maxDistance?: number
}

type FacePlacement = { model: string; scope: string; group: string; position?: Vec3; rotation?: number }

const KIT_TABLE = { w: 1.8288, d: 0.762, h: 0.74 }

/**
 * Give local faces their place on the stage. Camera targets and view directions
 * turn with the product, so a face is approached from the same side however the
 * product is rotated. Surface IDs are independent of dimensions and visibility,
 * preserving hidden artwork.
 */
export function placeFaces(faces: LocalFace[], { model, scope, group, position = [0, 0, 0], rotation = 0 }: FacePlacement): PrintableFace[] {
  const cos = Math.cos(rotation)
  const sin = Math.sin(rotation)
  const turn = ([x, y, z]: Vec3): Vec3 => [x * cos + z * sin, y, z * cos - x * sin]
  return faces.map((face) => {
    const [x, y, z] = turn(face.target)
    return {
      id: `${model}.${scope}.${face.name}`,
      objectId: `${model}.${scope}`,
      label: face.label,
      group: face.group ?? group,
      target: [x + position[0], y + position[1], z + position[2]],
      direction: turn(face.direction),
      width: face.width,
      height: face.height,
      depth: face.depth ?? 0,
      maxDistance: face.maxDistance,
    }
  })
}

export function tableFaces({ w: width, d: depth, h: height } = KIT_TABLE): LocalFace[] {
  const centre = height / 2 + 0.02
  return [
    { name: 'front', label: 'Front', target: [0, centre, depth / 2], direction: [0, 0, 1], width, height },
    { name: 'back', label: 'Back', target: [0, centre, -depth / 2], direction: [0, 0, -1], width, height },
    { name: 'left', label: 'Left', target: [-width / 2, centre, 0], direction: [-1, 0, 0], width: depth, height },
    { name: 'right', label: 'Right', target: [width / 2, centre, 0], direction: [1, 0, 0], width: depth, height },
    { name: 'top', label: 'Top', target: [0, height, 0], direction: [0, 1, 0.001], width, height: depth },
  ]
}

export function flagFaces(side: number, size: FlagSize, shape: FlagShape = 'feather'): LocalFace[] {
  const scale = FLAG_SIZES[size].h / FLAG_REFERENCE_HEIGHT
  const width = FLAG_SAIL_WIDTHS[shape] * scale
  return [1, -1].map((faceDirection) => ({
    name: faceDirection === 1 ? 'front' : 'back',
    label: faceDirection === 1 ? 'Front' : 'Back',
    target: [(side * width) / 2, (SAIL_GROUND_CLEARANCE + SAIL_HEIGHT / 2) * scale, 0],
    direction: [0, 0, faceDirection],
    width,
    height: SAIL_HEIGHT * scale,
    depth: 0.2,
  }))
}

export function bannerFaces(): LocalFace[] {
  return [1, -1].map((faceDirection) => ({
    name: faceDirection === 1 ? 'front' : 'back',
    label: faceDirection === 1 ? 'Front' : 'Back',
    target: [0, 1.1, 0],
    direction: [0, 0, faceDirection],
    width: 0.85,
    height: 2,
  }))
}

export function yardSignFaces(size: YardSignSize, doubleSided: boolean): LocalFace[] {
  const { w: width, h: height } = YARD_SIGN_SIZES[size]
  return (doubleSided ? [1, -1] : [1]).map((faceDirection) => ({
    name: faceDirection === 1 ? 'front' : 'back',
    label: faceDirection === 1 ? 'Front' : 'Back',
    target: [0, 0.3 + height / 2, faceDirection * 0.002],
    direction: [0, 0, faceDirection],
    width,
    height,
  }))
}

export function penFaces(): LocalFace[] {
  return [
    {
      name: 'barrel',
      label: 'Barrel',
      target: [-0.024, 0.0061, -0.0164],
      direction: [-Math.sin(0.6), 0.12, Math.cos(0.6)],
      width: 0.075,
      height: 0.022,
    },
  ]
}

/** Valances, roof panels, and both sides of each installed wall; groups are prefixed with the canopy's label. */
export function canopyFaces(size: TentSize, profile: CanopyProfile, wallPanels: TentWalls, label = 'Canopy'): LocalFace[] {
  const { w: width, d: depth } = TENT_SIZES[size]
  const halfWidth = width / 2
  const halfDepth = depth / 2
  const ridge = Math.max(0, halfWidth - halfDepth)
  const sides = [
    {
      id: 'front',
      label: 'Front',
      normal: [0, 0, 1] as Vec3,
      center: [0, 0, halfDepth] as Vec3,
      width,
      roof: [0, profile.eave + profile.rise / 2, halfDepth / 2] as Vec3,
    },
    {
      id: 'back',
      label: 'Back',
      normal: [0, 0, -1] as Vec3,
      center: [0, 0, -halfDepth] as Vec3,
      width,
      roof: [0, profile.eave + profile.rise / 2, -halfDepth / 2] as Vec3,
    },
    {
      id: 'left',
      label: 'Left',
      normal: [-1, 0, 0] as Vec3,
      center: [-halfWidth, 0, 0] as Vec3,
      width: depth,
      roof: [-ridge - halfDepth / 2, profile.eave + profile.rise / 2, 0] as Vec3,
    },
    {
      id: 'right',
      label: 'Right',
      normal: [1, 0, 0] as Vec3,
      center: [halfWidth, 0, 0] as Vec3,
      width: depth,
      roof: [ridge + halfDepth / 2, profile.eave + profile.rise / 2, 0] as Vec3,
    },
  ]
  const faces: LocalFace[] = []
  for (const side of sides) {
    const [normalX, , normalZ] = side.normal
    faces.push({
      name: `valance.${side.id}`,
      group: `${label} · valances`,
      label: side.label,
      target: [side.center[0], profile.eave - profile.valance / 2, side.center[2]],
      direction: side.normal,
      width: side.width,
      height: profile.valance,
    })
    faces.push({
      name: `roof.${side.id}`,
      group: `${label} · roof`,
      label: side.label,
      target: side.roof,
      direction: [normalX * profile.rise, halfDepth, normalZ * profile.rise],
      width: side.width,
      height: Math.hypot(halfDepth, profile.rise),
    })
    const wall = side.id === 'front' ? 'none' : wallPanels[side.id as keyof TentWalls]
    if (wall === 'none') {
      continue
    }
    const { width: panelWidth, height } = wallSize(side.width, profile.eave, wall)
    const target: Vec3 = [side.center[0] - normalX * WALL_INSET, height / 2 + WALL_INSET, side.center[2] - normalZ * WALL_INSET]
    faces.push({
      name: `wall.${side.id}.outside`,
      group: `${label} · walls`,
      label: `${side.label} wall · outside`,
      target,
      direction: side.normal,
      width: panelWidth,
      height,
    })
    // An inside wall must be viewed from within the tent, ahead of the opposite wall.
    faces.push({
      name: `wall.${side.id}.inside`,
      group: `${label} · walls`,
      label: `${side.label} wall · inside`,
      target,
      direction: [-normalX, 0, -normalZ],
      width: panelWidth,
      height,
      depth: 0,
      maxDistance: side.id === 'back' ? undefined : width - 0.3,
    })
  }
  return faces
}

function sceneItemFaces(item: SceneItem, label: string): LocalFace[] {
  switch (item.type) {
    case 'canopy':
      return canopyFaces(item.size, BUILDER_CANOPY, item.walls, label)
    case 'flag':
      return flagFaces(item.side, item.size, item.shape)
    case 'table':
      return tableFaces(TABLE_SIZES[item.size])
    case 'banner':
      return bannerFaces()
    case 'yard':
      return yardSignFaces(item.size, item.doubleSided)
    case 'pen':
      return penFaces()
  }
}

/** Every printable surface of the current product, with the camera target and direction for each. */
export function getPrintableFaces(configuration: ProductConfiguration): PrintableFace[] {
  const { model } = configuration
  const faces: PrintableFace[] = []
  const add = (scope: string, group: string, local: LocalFace[], x = 0, z = 0) => {
    faces.push(...placeFaces(local, { model, scope, group, position: [x, 0, z] }))
  }

  switch (model) {
    case 'kit': {
      const { flagOffsetX, flagPositionZ, tablePositionZ } = getEventDisplayLayout(configuration.tentSize)
      add('canopy', 'Canopy', canopyFaces(configuration.tentSize, STANDARD_CANOPY, getWallPanels(configuration.walls)))
      add('flag-left', 'Left flag', flagFaces(-1, '12ft'), -flagOffsetX, flagPositionZ)
      add('flag-right', 'Right flag', flagFaces(1, '12ft'), flagOffsetX, flagPositionZ)
      add('table', 'Table cover', tableFaces(), 0, tablePositionZ)
      break
    }
    case 'premium': {
      const { flagOffsetX, flagPositionZ, bannerOffsetX, bannerPositionZ, tableOffsetX, tablePositionZ } = getPremiumKitLayout()
      add('canopy', 'Canopy', canopyFaces('10x20', STANDARD_CANOPY, getWallPanels(configuration.walls)))
      add('flag-left', 'Left flag', flagFaces(-1, '12ft'), -flagOffsetX, flagPositionZ)
      add('flag-right', 'Right flag', flagFaces(1, '12ft'), flagOffsetX, flagPositionZ)
      add('table-left', 'Left table', tableFaces(), -tableOffsetX, tablePositionZ)
      add('table-right', 'Right table', tableFaces(), tableOffsetX, tablePositionZ)
      add('banner-left', 'Left banner', bannerFaces(), -bannerOffsetX, bannerPositionZ)
      add('banner-right', 'Right banner', bannerFaces(), bannerOffsetX, bannerPositionZ)
      break
    }
    case 'canopy':
      add('canopy', 'Canopy', canopyFaces(configuration.tentSize, STANDARD_CANOPY, getWallPanels(configuration.walls)))
      break
    case 'builder': {
      const { builder } = configuration
      const layout = getTentBuilderLayout(builder)
      add('canopy', 'Canopy', canopyFaces(builder.size, BUILDER_CANOPY, builder.walls))
      for (const flag of layout.flags) {
        add(flag.id, flag.label, flagFaces(flag.side, builder.flagSize, builder.flagShape), flag.position[0], flag.position[2])
      }
      for (const table of layout.tables) {
        add(table.id, table.label, tableFaces(TABLE_SIZES[builder.tableSize]), table.position[0], table.position[2])
      }
      for (const banner of layout.banners) {
        add(banner.id, banner.label, bannerFaces(), banner.position[0], banner.position[2])
      }
      break
    }
    case 'scene':
      // Every piece carries its own placement; its faces move and turn with it.
      for (const item of configuration.scene.items) {
        const label = getSceneItemLabel(item)
        faces.push(...placeFaces(sceneItemFaces(item, label), { model, scope: item.id, group: label, ...getSceneItemTransform(item) }))
      }
      break
    case 'table':
      add('table', 'Table cover', tableFaces())
      break
    case 'flag':
      add('flag', 'Flag', flagFaces(1, configuration.flagSize, configuration.flagShape))
      break
    case 'yard':
      add('yard', 'Yard sign', yardSignFaces(configuration.yardSize, configuration.yardDoubleSided))
      break
    case 'pen':
      add('pen', 'Stylus pen', penFaces())
      break
  }
  return faces
}
