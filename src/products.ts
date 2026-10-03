import type { WallMode } from './scene/Canopy'
import type { FlagShape } from './scene/Flag'
import { FLAG_SIZES, TENT_SIZES, YARD_SIGN_SIZES, type FlagSize, type TentSize, type YardSignSize } from './scene/sizes'
import { DEFAULT_TENT_BUILDER, type TentBuilderConfiguration } from './tentBuilder'

export type ModelKey = 'kit' | 'premium' | 'canopy' | 'flag' | 'table' | 'yard' | 'pen' | 'builder'

export type ProductConfiguration = {
  model: ModelKey
  tentSize: TentSize
  walls: WallMode
  flagShape: FlagShape
  flagSize: FlagSize
  yardSize: YardSignSize
  yardDoubleSided: boolean
  builder: TentBuilderConfiguration
}

export const DEFAULT_CONFIGURATION: ProductConfiguration = {
  model: 'kit',
  tentSize: '10x10',
  walls: 'none',
  flagShape: 'feather',
  flagSize: '10ft',
  yardSize: '18x24',
  yardDoubleSided: true,
  builder: DEFAULT_TENT_BUILDER,
}

export const PRODUCTS = {
  kit: { label: 'Full kit', title: 'Your next event. Reimagined.', detail: 'Canopy, feather flags & fitted table cover', number: '01' },
  premium: {
    label: 'Premium kit',
    title: 'Make a bigger impression.',
    detail: '10 × 20 ft canopy, flags, banners & two tables',
    number: '02',
  },
  canopy: { label: 'Canopy tent', title: 'A space of your own.', detail: 'Printed canopy with an aluminum folding frame', number: '03' },
  flag: { label: 'Flag', title: 'Made to stand out.', detail: 'Lightweight printed fabric & a flexible pole', number: '04' },
  table: { label: 'Table cover', title: 'Every detail, covered.', detail: '6 ft stretch-fit cover with tensioned corners', number: '05' },
  yard: { label: 'Yard sign', title: 'Get your message out there.', detail: 'Corrugated sign panel & galvanized wire stake', number: '06' },
  pen: { label: 'Stylus pen', title: 'A little everyday impact.', detail: 'Printed barrel, chrome accents & a soft stylus', number: '07' },
  builder: {
    label: 'Tent builder',
    title: 'Your space. Piece by piece.',
    detail: 'Build a custom tent display with walls, flags, tables & banners',
    number: '08',
  },
}
export const WALL_OPTIONS: { key: WallMode; label: string }[] = [
  { key: 'none', label: 'Open' },
  { key: 'back', label: 'Back wall' },
  { key: 'half', label: 'Side skirts' },
  { key: 'full', label: 'Full walls' },
]
export const ROTATION_SPEEDS = { slow: 0.25, normal: 0.55, fast: 1.1 }

export type RotationSpeed = keyof typeof ROTATION_SPEEDS

export const PRODUCT_OPTIONS = (Object.keys(PRODUCTS) as ModelKey[]).map((key) => ({ key, label: PRODUCTS[key].label }))
export const TENT_SIZE_OPTIONS = (Object.keys(TENT_SIZES) as TentSize[]).map((key) => ({ key, label: TENT_SIZES[key].label }))
export const FLAG_SIZE_OPTIONS = (Object.keys(FLAG_SIZES) as FlagSize[]).map((key) => ({ key, label: FLAG_SIZES[key].label }))
export const YARD_SIGN_SIZE_OPTIONS = (Object.keys(YARD_SIGN_SIZES) as YardSignSize[]).map((key) => ({
  key,
  label: YARD_SIGN_SIZES[key].label,
}))
export const FLAG_SHAPE_OPTIONS: { key: FlagShape; label: string }[] = [
  { key: 'feather', label: 'Feather' },
  { key: 'teardrop', label: 'Teardrop' },
  { key: 'rectangle', label: 'Rectangle' },
]
export const PRINT_SIDE_OPTIONS = [
  { key: 'single', label: 'Single-sided' },
  { key: 'double', label: 'Double-sided' },
]

export function getProductDimension(configuration: ProductConfiguration) {
  switch (configuration.model) {
    case 'builder':
      return `${TENT_SIZES[configuration.builder.size].label} · 10 ft tall`
    case 'premium':
      return '10 × 20 ft'
    case 'kit':
    case 'canopy':
      return TENT_SIZES[configuration.tentSize].label
    case 'flag':
      return FLAG_SIZES[configuration.flagSize].label
    case 'yard':
      return YARD_SIGN_SIZES[configuration.yardSize].label
    case 'table':
      return '6 ft'
    case 'pen':
      return '14 cm'
  }
}

export function isKit(model: ModelKey) {
  return model === 'kit' || model === 'premium' || model === 'builder'
}
