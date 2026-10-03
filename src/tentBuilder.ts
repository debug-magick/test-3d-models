import type { FlagShape } from './scene/Flag'
import type { TentWalls } from './scene/canopyOptions'
import type { FlagSize, TableSize, TentSize } from './scene/sizes'

export type AccessoryCount = 0 | 1 | 2
export type TentBuilderConfiguration = {
  size: TentSize
  walls: TentWalls
  flags: AccessoryCount
  flagShape: FlagShape
  flagSize: FlagSize
  tables: AccessoryCount
  tableSize: TableSize
  banners: AccessoryCount
}

export const DEFAULT_TENT_BUILDER: TentBuilderConfiguration = {
  size: '10x10',
  walls: { back: 'full', left: 'half', right: 'half' },
  flags: 2,
  flagShape: 'feather',
  flagSize: '10ft',
  tables: 1,
  tableSize: '6ft',
  banners: 0,
}

export const TENT_BUILDER_PRESETS: { key: string; label: string; configuration: TentBuilderConfiguration }[] = [
  {
    key: 'canopy',
    label: 'Open tent',
    configuration: { ...DEFAULT_TENT_BUILDER, walls: { back: 'none', left: 'none', right: 'none' }, flags: 0, tables: 0 },
  },
  { key: 'booth', label: 'Event booth', configuration: DEFAULT_TENT_BUILDER },
  {
    key: 'display',
    label: 'Full display',
    configuration: { ...DEFAULT_TENT_BUILDER, size: '10x20', tables: 2, banners: 2 },
  },
]
