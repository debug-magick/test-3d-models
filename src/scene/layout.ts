import type { ProductConfiguration } from '../products'
import type { TentBuilderConfiguration } from '../tentBuilder'
import type { ClearRect } from './Ground'
import { FLAG_BASE_HALF_WIDTH, FLAG_REFERENCE_HEIGHT, FLAG_SAIL_WIDTHS, FLAG_SIZES, TABLE_SIZES, TENT_SIZES, YARD_SIGN_SIZES, type FlagSize, type TentSize } from './sizes'
import { BUILDER_CANOPY } from './canopyOptions'
import { getSceneLayout } from './composition'

export type Framing = { target: [number, number, number]; radius: number; width: number; height: number; depth: number }

const TABLE_CLEARANCE: ClearRect[] = [{ x: 0, z: 0, hw: 1, hd: 0.5 }]
function flagClearance(x: number, z: number, size: FlagSize) {
  const radius = FLAG_BASE_HALF_WIDTH * FLAG_SIZES[size].h / FLAG_REFERENCE_HEIGHT + 0.07
  return { x, z, hw: radius, hd: radius }
}

export function getEventDisplayLayout(tentSize: TentSize) {
  const { w: width, d: depth } = TENT_SIZES[tentSize]
  return {
    flagOffsetX: width / 2 + 0.7,
    flagPositionZ: -0.2,
    tablePositionZ: width > 4 ? depth / 2 + 0.55 : depth / 2 - 0.38,
  }
}

export function getPremiumKitLayout() {
  const { w: width, d: depth } = TENT_SIZES['10x20']
  return {
    flagOffsetX: width / 2 + 1.2,
    flagPositionZ: 0.1,
    bannerOffsetX: width / 2 + 2.5,
    bannerPositionZ: 0.5,
    tableOffsetX: 1.05,
    tablePositionZ: depth / 2 - 0.15,
  }
}

/** Shared by the model, artwork camera targets, framing, and grass clearance. */
export function getTentBuilderLayout(configuration: TentBuilderConfiguration) {
  const { w: width, d: depth } = TENT_SIZES[configuration.size]
  const table = TABLE_SIZES[configuration.tableSize]
  const tableSpan = configuration.tables * table.w + Math.max(0, configuration.tables - 1) * 0.18
  const tablesFitInside = tableSpan < width - 0.2
  const tableZ = tablesFitInside ? depth / 2 - table.d / 2 - 0.18 : depth / 2 + table.d / 2 + 0.2
  const outerEdge = Math.max(width / 2, tableSpan / 2)
  const flagX = outerEdge + (configuration.banners ? 1.6 : 0.42)
  const bannerX = outerEdge + 0.65
  const flagWidth = (FLAG_SAIL_WIDTHS[configuration.flagShape] * FLAG_SIZES[configuration.flagSize].h) / FLAG_REFERENCE_HEIGHT
  const flags = Array.from({ length: configuration.flags }, (_, index) => {
    const side: -1 | 1 = index === 0 ? -1 : 1
    return { id: `flag-${index + 1}`, label: `${index === 0 ? 'Left' : 'Right'} flag`, side, position: [side * flagX, 0, depth / 2 - 0.15] as [number, number, number] }
  })
  const tables = Array.from({ length: configuration.tables }, (_, index) => ({
    id: `table-${index + 1}`,
    label: configuration.tables === 1 ? 'Table cover' : `${index === 0 ? 'Left' : 'Right'} table`,
    position: [(index - (configuration.tables - 1) / 2) * (table.w + 0.18), 0, tableZ] as [number, number, number],
  }))
  const banners = Array.from({ length: configuration.banners }, (_, index) => ({
    id: `banner-${index + 1}`,
    label: `${index === 0 ? 'Left' : 'Right'} banner`,
    position: [(index === 0 ? -1 : 1) * bannerX, 0, depth / 2 - 0.2] as [number, number, number],
  }))
  const halfWidth = Math.max(width / 2, tableSpan / 2, configuration.flags ? flagX + flagWidth : 0, configuration.banners ? bannerX + 0.46 : 0)
  const height = Math.max(BUILDER_CANOPY.eave + BUILDER_CANOPY.rise, configuration.flags ? FLAG_SIZES[configuration.flagSize].h + 0.08 : 0)
  const front = Math.max(depth / 2, configuration.tables ? tableZ + table.d / 2 : 0, configuration.flags ? depth / 2 + 0.25 : 0)
  const totalDepth = depth / 2 + front
  const framing: Framing = {
    target: [0, height / 2, (front - depth / 2) / 2],
    radius: Math.hypot(halfWidth, height / 2, totalDepth / 2),
    width: halfWidth * 2,
    height,
    depth: totalDepth,
  }
  const clearance: ClearRect[] = [
    ...tables.map(({ position: [x, , z] }) => ({ x, z, hw: table.w / 2 + 0.08, hd: table.d / 2 + 0.08 })),
    ...banners.map(({ position: [x, , z] }) => ({ x, z, hw: 0.55, hd: 0.3 })),
    ...flags.map(({ position: [x, , z] }) => flagClearance(x, z, configuration.flagSize)),
  ]
  return { flags, tables, banners, framing, clearance, tablesFitInside }
}

export function getProductFraming(configuration: ProductConfiguration): Framing {
  const { model, tentSize, flagSize, yardSize } = configuration

  switch (model) {
    case 'builder':
      return getTentBuilderLayout(configuration.builder).framing
    case 'scene':
      return getSceneLayout(configuration.scene).framing
    case 'pen':
      return { target: [0, 0.016, 0], radius: 0.075, width: 0.145, height: 0.025, depth: 0.04 }
    case 'table':
      return { target: [0, 0.4, 0], radius: 1.05, width: 1.83, height: 0.74, depth: 0.76 }
    case 'yard': {
      const { w: width, h: height } = YARD_SIGN_SIZES[yardSize]
      return {
        target: [0, 0.2 + height / 2, 0],
        radius: Math.hypot(width / 2, (height + 0.3) / 2),
        width,
        height: height + 0.3,
        depth: 0.02,
      }
    }
    case 'flag': {
      const { h: height } = FLAG_SIZES[flagSize]
      return { target: [height * 0.08, height / 2, 0], radius: height * 0.54, width: height * 0.32, height, depth: 0.4 }
    }
    case 'premium':
      return { target: [0, 1.6, 0], radius: 6.2, width: 12, height: 3.66, depth: 3.05 }
    case 'kit':
    case 'canopy': {
      const halfWidth = TENT_SIZES[tentSize].w / 2
      const isFullKit = model === 'kit'
      return {
        target: [0, 1.6, 0],
        radius: isFullKit ? Math.hypot(halfWidth + 1.4, 1.6) : Math.hypot(halfWidth, 1.65, 0.6),
        width: isFullKit ? halfWidth * 2 + 2.9 : halfWidth * 2,
        height: isFullKit ? 3.66 : 3.3,
        depth: isFullKit && halfWidth > 2 ? 4.5 : 3.05,
      }
    }
  }
}

export function getGrassRadius({ model, tentSize, builder, scene }: ProductConfiguration) {
  switch (model) {
    case 'builder':
      return getTentBuilderLayout(builder).framing.width / 2 + 2
    case 'scene':
      return getSceneLayout(scene).extent + 2
    case 'premium':
      return 8
    case 'kit':
      return TENT_SIZES[tentSize].w / 2 + 3
    case 'canopy':
      return 5
    default:
      return 3
  }
}

export function getGrassClearance({ model, tentSize, builder, scene, flagSize }: ProductConfiguration): ClearRect[] | undefined {
  switch (model) {
    case 'builder':
      return getTentBuilderLayout(builder).clearance
    case 'scene':
      return getSceneLayout(scene).clearance
    case 'premium': {
      const { flagOffsetX, flagPositionZ, bannerOffsetX, bannerPositionZ, tablePositionZ } = getPremiumKitLayout()
      return [
        { x: 0, z: tablePositionZ, hw: 2.2, hd: 0.6 },
        ...[-1, 1].map((sign) => ({ x: sign * bannerOffsetX, z: bannerPositionZ, hw: 0.6, hd: 0.3 })),
        ...[-1, 1].map((sign) => flagClearance(sign * flagOffsetX, flagPositionZ, '12ft')),
      ]
    }
    case 'flag':
      return [flagClearance(0, 0, flagSize)]
    case 'table':
      return TABLE_CLEARANCE
    case 'kit': {
      const { flagOffsetX, flagPositionZ, tablePositionZ } = getEventDisplayLayout(tentSize)
      return [
        { x: 0, z: tablePositionZ, hw: 1.1, hd: 0.6 },
        ...[-1, 1].map((sign) => flagClearance(sign * flagOffsetX, flagPositionZ, '12ft')),
      ]
    }
    default:
      return undefined
  }
}
