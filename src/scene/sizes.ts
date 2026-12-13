const FT = 0.3048
const INCH = 0.0254

export type TableSize = '4ft' | '6ft' | '8ft'

/** Table dimensions from the supplied product reference. */
export const TABLE_SIZES: Record<TableSize, { label: string; w: number; d: number; h: number }> = {
  '4ft': { label: '4 ft', w: 48 * INCH, d: 24 * INCH, h: 29 * INCH },
  '6ft': { label: '6 ft', w: 72 * INCH, d: 30 * INCH, h: 29 * INCH },
  '8ft': { label: '8 ft', w: 95 * INCH, d: 30 * INCH, h: 29 * INCH },
}

export type TentSize = '10x10' | '10x15' | '10x20'

/** Available canopy footprints (width × depth, feet). */
export const TENT_SIZES: Record<TentSize, { label: string; w: number; d: number }> = {
  '10x10': { label: '10×10 ft', w: 10 * FT, d: 10 * FT },
  '10x15': { label: '10×15 ft', w: 15 * FT, d: 10 * FT },
  '10x20': { label: '10×20 ft', w: 20 * FT, d: 10 * FT },
}

export type FlagSize = '6ft' | '7ft' | '10ft' | '12ft' | '14ft'

/** Available flag heights (total, ground to tip). */
export const FLAG_SIZES: Record<FlagSize, { label: string; h: number }> = {
  '6ft': { label: '6 ft', h: 6 * FT },
  '7ft': { label: '7 ft', h: 7 * FT },
  '10ft': { label: '10 ft', h: 10 * FT },
  '12ft': { label: '12 ft', h: 12 * FT },
  '14ft': { label: '14 ft', h: 14 * FT },
}

export type FlagShape = 'feather' | 'teardrop' | 'rectangle'

/** Total flag height at which the sail widths and the printable-face targets are defined. */
export const SAIL_HEIGHT = 3.05
export const SAIL_GROUND_CLEARANCE = 0.42
export const FLAG_REFERENCE_HEIGHT = SAIL_GROUND_CLEARANCE + SAIL_HEIGHT
export const FLAG_BASE_HALF_WIDTH = 0.24

/** Sail width from the pole at the reference height; the sail scales with the chosen flag height. */
export const FLAG_SAIL_WIDTHS: Record<FlagShape, number> = { feather: 0.72, teardrop: 0.95, rectangle: 0.78 }

export type YardSignSize = '12x18' | '18x24' | '24x24' | '24x36'

/** Available yard-sign panel sizes (catalog height × width, inches). */
export const YARD_SIGN_SIZES: Record<YardSignSize, { label: string; w: number; h: number }> = {
  '12x18': { label: '12×18″', w: 18 * INCH, h: 12 * INCH },
  '18x24': { label: '18×24″', w: 24 * INCH, h: 18 * INCH },
  '24x24': { label: '24×24″', w: 24 * INCH, h: 24 * INCH },
  '24x36': { label: '24×36″', w: 36 * INCH, h: 24 * INCH },
}
