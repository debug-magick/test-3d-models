import { FLAG_SIZES, TABLE_SIZES, TENT_SIZES, YARD_SIGN_SIZES, type FlagSize, type TentSize } from './sizes'
import type { ProductConfiguration } from '../products'
import { getEventDisplayLayout, getPremiumKitLayout, getTentBuilderLayout } from './layout'
import type { FlagShape } from './Flag'
import { BUILDER_CANOPY, STANDARD_CANOPY, getWallPanels, type CanopyProfile, type TentWalls } from './canopyOptions'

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

const FLAG_WIDTHS: Record<FlagShape, number> = { feather: 0.72, teardrop: 0.95, rectangle: 0.78 }

/** Surface IDs are independent of dimensions and visibility, preserving hidden artwork. */
export function getPrintableFaces(configuration: ProductConfiguration): PrintableFace[] {
  const faces: PrintableFace[] = []
  const { model } = configuration
  function addFace({
    scope,
    group,
    name,
    label,
    target,
    direction,
    width,
    height,
    depth = 0,
    maxDistance,
  }: {
    scope: string
    name: string
    group: string
    label: string
    target: Vec3
    direction: Vec3
    width: number
    height: number
    depth?: number
    maxDistance?: number
  }) {
    faces.push({
      id: `${model}.${scope}.${name}`,
      objectId: `${model}.${scope}`,
      group,
      label,
      target,
      direction,
      width,
      height,
      depth,
      maxDistance,
    })
  }
  function addTableFaces(scope: string, group: string, x = 0, z = 0, dimensions = { w: 1.8288, d: 0.762, h: 0.74 }) {
    const { w: width, d: depth, h: height } = dimensions
    addFace({
      scope,
      group,
      name: 'front',
      label: 'Front',
      target: [x, height / 2 + 0.02, z + depth / 2],
      direction: [0, 0, 1],
      width,
      height,
    })
    addFace({
      scope,
      group,
      name: 'back',
      label: 'Back',
      target: [x, height / 2 + 0.02, z - depth / 2],
      direction: [0, 0, -1],
      width,
      height,
    })
    addFace({
      scope,
      group,
      name: 'left',
      label: 'Left',
      target: [x - width / 2, height / 2 + 0.02, z],
      direction: [-1, 0, 0],
      width: depth,
      height,
    })
    addFace({
      scope,
      group,
      name: 'right',
      label: 'Right',
      target: [x + width / 2, height / 2 + 0.02, z],
      direction: [1, 0, 0],
      width: depth,
      height,
    })
    addFace({
      scope,
      group,
      name: 'top',
      label: 'Top',
      target: [x, height, z],
      direction: [0, 1, 0.001],
      width,
      height: depth,
    })
  }
  function addFlagFaces(scope: string, group: string, x: number, z: number, side: number, size: FlagSize, shape: FlagShape = 'feather') {
    const scale = FLAG_SIZES[size].h / 3.47
    const width = FLAG_WIDTHS[shape] * scale
    for (const faceDirection of [1, -1]) {
      addFace({
        scope,
        group,
        name: faceDirection === 1 ? 'front' : 'back',
        label: faceDirection === 1 ? 'Front' : 'Back',
        target: [x + (side * width) / 2, (0.42 + 3.05 / 2) * scale, z],
        direction: [0, 0, faceDirection],
        width,
        height: 3.05 * scale,
        depth: 0.2,
      })
    }
  }
  function addCanopyFaces(size: TentSize, profile: CanopyProfile = STANDARD_CANOPY, wallPanels: TentWalls = getWallPanels(configuration.walls)) {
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
    for (const side of sides) {
      const [normalX, , normalZ] = side.normal
      addFace({
        scope: 'canopy',
        group: 'Canopy · valances',
        name: `valance.${side.id}`,
        label: side.label,
        target: [side.center[0], profile.eave - profile.valance / 2, side.center[2]],
        direction: side.normal,
        width: side.width,
        height: profile.valance,
      })
      addFace({
        scope: 'canopy',
        group: 'Canopy · roof',
        name: `roof.${side.id}`,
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
      const height = wall === 'half' ? 0.95 : profile.eave - 0.07
      const target: Vec3 = [side.center[0] - normalX * 0.035, height / 2 + 0.035, side.center[2] - normalZ * 0.035]
      addFace({
        scope: 'canopy',
        group: 'Canopy · walls',
        name: `wall.${side.id}.outside`,
        label: `${side.label} wall · outside`,
        target,
        direction: side.normal,
        width: side.width - 0.07,
        height,
      })
      addFace({
        scope: 'canopy',
        group: 'Canopy · walls',
        name: `wall.${side.id}.inside`,
        label: `${side.label} wall · inside`,
        target,
        direction: [-normalX, 0, -normalZ],
        width: side.width - 0.07,
        height,
        depth: 0,
        maxDistance: side.id === 'back' ? undefined : width - 0.3,
      })
    }
  }
  if (model === 'kit' || model === 'premium' || model === 'canopy') {
    addCanopyFaces(model === 'premium' ? '10x20' : configuration.tentSize)
  }
  if (model === 'builder') {
    const builder = configuration.builder
    const layout = getTentBuilderLayout(builder)
    addCanopyFaces(builder.size, BUILDER_CANOPY, builder.walls)
    for (const flag of layout.flags) {
      addFlagFaces(flag.id, flag.label, flag.position[0], flag.position[2], flag.side, builder.flagSize, builder.flagShape)
    }
    for (const table of layout.tables) {
      addTableFaces(table.id, table.label, table.position[0], table.position[2], TABLE_SIZES[builder.tableSize])
    }
    for (const banner of layout.banners) {
      for (const direction of [1, -1]) {
        addFace({
          scope: banner.id,
          group: banner.label,
          name: direction === 1 ? 'front' : 'back',
          label: direction === 1 ? 'Front' : 'Back',
          target: [banner.position[0], 1.1, banner.position[2]],
          direction: [0, 0, direction],
          width: 0.85,
          height: 2,
        })
      }
    }
  }
  if (model === 'kit' || model === 'premium') {
    const isPremiumKit = model === 'premium'
    const { flagOffsetX, flagPositionZ } = isPremiumKit ? getPremiumKitLayout() : getEventDisplayLayout(configuration.tentSize)
    addFlagFaces('flag-left', 'Left flag', -flagOffsetX, flagPositionZ, -1, '12ft')
    addFlagFaces('flag-right', 'Right flag', flagOffsetX, flagPositionZ, 1, '12ft')
    if (isPremiumKit) {
      const { tableOffsetX, tablePositionZ, bannerOffsetX, bannerPositionZ } = getPremiumKitLayout()
      addTableFaces('table-left', 'Left table', -tableOffsetX, tablePositionZ)
      addTableFaces('table-right', 'Right table', tableOffsetX, tablePositionZ)
      for (const side of [-1, 1]) {
        for (const faceDirection of [1, -1]) {
          addFace({
            scope: `banner-${side < 0 ? 'left' : 'right'}`,
            group: `${side < 0 ? 'Left' : 'Right'} banner`,
            name: faceDirection === 1 ? 'front' : 'back',
            label: faceDirection === 1 ? 'Front' : 'Back',
            target: [side * bannerOffsetX, 1.1, bannerPositionZ],
            direction: [0, 0, faceDirection],
            width: 0.85,
            height: 2,
          })
        }
      }
    } else {
      addTableFaces('table', 'Table cover', 0, getEventDisplayLayout(configuration.tentSize).tablePositionZ)
    }
  }
  if (model === 'table') {
    addTableFaces('table', 'Table cover')
  }
  if (model === 'flag') {
    addFlagFaces('flag', 'Flag', 0, 0, 1, configuration.flagSize, configuration.flagShape)
  }
  if (model === 'yard') {
    const { w: width, h: height } = YARD_SIGN_SIZES[configuration.yardSize]
    for (const faceDirection of configuration.yardDoubleSided ? [1, -1] : [1]) {
      addFace({
        scope: 'yard',
        group: 'Yard sign',
        name: faceDirection === 1 ? 'front' : 'back',
        label: faceDirection === 1 ? 'Front' : 'Back',
        target: [0, 0.3 + height / 2, faceDirection * 0.002],
        direction: [0, 0, faceDirection],
        width,
        height,
      })
    }
  }
  if (model === 'pen') {
    addFace({
      scope: 'pen',
      group: 'Stylus pen',
      name: 'barrel',
      label: 'Barrel',
      target: [-0.024, 0.0061, -0.0164],
      direction: [-Math.sin(0.6), 0.12, Math.cos(0.6)],
      width: 0.075,
      height: 0.022,
    })
  }
  return faces
}
