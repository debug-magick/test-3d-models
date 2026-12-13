export type WallMode = 'none' | 'back' | 'half' | 'full'
export type WallPanel = 'none' | 'half' | 'full'
export type TentWalls = Record<'back' | 'left' | 'right', WallPanel>
export type CanopyProfile = { eave: number; valance: number; rise: number }

export const STANDARD_CANOPY: CanopyProfile = { eave: 2.35, valance: 0.32, rise: 0.95 }
// The builder follows the 10 ft overall height in the supplied reference.
export const BUILDER_CANOPY: CanopyProfile = { eave: 2.25, valance: 0.3, rise: 0.798 }

export const WALL_INSET = 0.035

export function canopySides(width: number, depth: number) {
  return [
    { id: 'front', rotation: 0, span: width, distance: depth / 2, top: width - depth },
    { id: 'back', rotation: Math.PI, span: width, distance: depth / 2, top: width - depth },
    { id: 'right', rotation: Math.PI / 2, span: depth, distance: width / 2, top: 0 },
    { id: 'left', rotation: -Math.PI / 2, span: depth, distance: width / 2, top: 0 },
  ] as const
}

export function wallSize(span: number, eave: number, mode: 'half' | 'full') {
  return { width: span - 2 * WALL_INSET, height: mode === 'half' ? 0.95 : eave - 2 * WALL_INSET }
}

export function getWallPanels(mode: WallMode): TentWalls {
  return {
    back: mode === 'none' ? 'none' : 'full',
    left: mode === 'half' ? 'half' : mode === 'full' ? 'full' : 'none',
    right: mode === 'half' ? 'half' : mode === 'full' ? 'full' : 'none',
  }
}
