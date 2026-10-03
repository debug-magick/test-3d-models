export type WallMode = 'none' | 'back' | 'half' | 'full'
export type WallPanel = 'none' | 'half' | 'full'
export type TentWalls = Record<'back' | 'left' | 'right', WallPanel>
export type CanopyProfile = { eave: number; valance: number; rise: number }

export const STANDARD_CANOPY: CanopyProfile = { eave: 2.35, valance: 0.32, rise: 0.95 }
// The builder follows the 10 ft overall height in the supplied reference.
export const BUILDER_CANOPY: CanopyProfile = { eave: 2.25, valance: 0.3, rise: 0.798 }

export function getWallPanels(mode: WallMode): TentWalls {
  return {
    back: mode === 'none' ? 'none' : 'full',
    left: mode === 'half' ? 'half' : mode === 'full' ? 'full' : 'none',
    right: mode === 'half' ? 'half' : mode === 'full' ? 'full' : 'none',
  }
}
