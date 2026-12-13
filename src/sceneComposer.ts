import type { TentWalls } from './scene/canopyOptions'
import type { FlagShape, FlagSize, TableSize, TentSize, YardSignSize } from './scene/sizes'

/**
 * A composed scene is plain data: a list of pieces, each standing at its own
 * spot on the ground. The rendered model, the printable faces, the camera
 * framing, and the grass clearance are all derived from this one description,
 * so they can never disagree about where a piece is.
 */
export type SceneItemType = 'canopy' | 'flag' | 'table' | 'banner' | 'yard' | 'pen'

/** Metres from the stage centre (x: left/right, z: back/front) and a turn about the vertical axis in degrees. */
export type Placement = { x: number; z: number; rotation: number }

type Piece<T extends SceneItemType, Options = object> = Placement & { id: string; type: T } & Options

export type SceneItem =
  | Piece<'canopy', { size: TentSize; walls: TentWalls }>
  | Piece<'flag', { shape: FlagShape; size: FlagSize; side: 1 | -1 }>
  | Piece<'table', { size: TableSize }>
  | Piece<'banner'>
  | Piece<'yard', { size: YardSignSize; doubleSided: boolean }>
  | Piece<'pen'>

export type SceneItemOf<T extends SceneItemType> = Extract<SceneItem, { type: T }>
export type SceneComposition = { items: SceneItem[] }

/** Keep the stage at a size the camera, shadows, and grass handle well. */
export const SCENE_LIMITS = { maxItems: 12, range: 7 }

export const SCENE_ITEM_TYPES: { key: SceneItemType; label: string }[] = [
  { key: 'canopy', label: 'Canopy tent' },
  { key: 'flag', label: 'Flag' },
  { key: 'table', label: 'Table cover' },
  { key: 'banner', label: 'Roll-up banner' },
  { key: 'yard', label: 'Yard sign' },
  { key: 'pen', label: 'Stylus pen' },
]

const PIECE_NAMES: Record<SceneItemType, string> = {
  canopy: 'Canopy',
  flag: 'Flag',
  table: 'Table',
  banner: 'Banner',
  yard: 'Yard sign',
  pen: 'Pen',
}

function pieceNumber(item: Pick<SceneItem, 'id' | 'type'>) {
  return Number(item.id.slice(item.type.length + 1)) || 0
}

/** "flag-3" reads as "Flag 3". The number lives in the ID, so labels stay put when other pieces are removed. */
export function getSceneItemLabel(item: SceneItem) {
  return `${PIECE_NAMES[item.type]} ${pieceNumber(item)}`
}

/** The stored placement as the renderer and face builders use it: a position vector and a rotation in radians. */
export function getSceneItemTransform({ x, z, rotation }: Placement) {
  return { position: [x, 0, z] as [number, number, number], rotation: (rotation * Math.PI) / 180 }
}

/** A fresh piece with catalog defaults and an ID that no current piece uses. */
export function createSceneItem(type: SceneItemType, items: SceneItem[], placement: Partial<Placement> = {}): SceneItem {
  const next = Math.max(0, ...items.filter((item) => item.type === type).map(pieceNumber)) + 1
  const base = { id: `${type}-${next}`, x: 0, z: 0, rotation: 0, ...placement }
  switch (type) {
    case 'canopy':
      return { ...base, type, size: '10x10', walls: { back: 'full', left: 'none', right: 'none' } }
    case 'flag':
      return { ...base, type, shape: 'feather', size: '10ft', side: 1 }
    case 'table':
      return { ...base, type, size: '6ft' }
    case 'banner':
      return { ...base, type }
    case 'yard':
      return { ...base, type, size: '18x24', doubleSided: true }
    case 'pen':
      return { ...base, type }
  }
}

type Options<T extends SceneItemType> = Partial<Omit<SceneItemOf<T>, keyof Placement | 'id' | 'type'>>
type AddPiece = <T extends SceneItemType>(type: T, placement?: Partial<Placement>, options?: Options<T>) => void

/** Build a scene by adding pieces in order; IDs are assigned as they are added. */
export function composeScene(define: (add: AddPiece) => void): SceneComposition {
  const items: SceneItem[] = []
  define((type, placement = {}, options = {}) => {
    items.push({ ...createSceneItem(type, items, placement), ...options } as SceneItem)
  })
  return { items }
}

export const EMPTY_SCENE: SceneComposition = { items: [] }

const EVENT_BOOTH_SCENE = composeScene((add) => {
  add('canopy', { x: 0, z: 0 }, { walls: { back: 'full', left: 'half', right: 'half' } })
  add('flag', { x: -3.1, z: 1.4 }, { side: -1 })
  add('flag', { x: 3.1, z: 1.4 })
  add('table', { z: 0.9 })
  add('banner', { x: 2.2, z: 1.3 })
  add('yard', { x: -2.3, z: 2.4, rotation: 25 })
})

const ROADSIDE_SCENE = composeScene((add) => {
  add('yard', { x: -1.2, z: 0.1, rotation: -12 })
  add('yard', { x: 0, z: 0 }, { size: '24x36' })
  add('yard', { x: 1.2, z: 0.1, rotation: 12 })
  add('flag', { x: 2.6, z: -0.6 }, { shape: 'teardrop', size: '7ft' })
})

const SHOWCASE_SCENE = composeScene((add) => {
  add('canopy', { x: 0, z: -0.5 }, { size: '10x15', walls: { back: 'full', left: 'full', right: 'none' } })
  add('flag', { x: 3, z: 0.6 }, { shape: 'rectangle', size: '14ft' })
  add('banner', { x: -3, z: 0.4, rotation: 20 })
  add('table', { x: 0.6, z: 2 }, { size: '8ft' })
  add('yard', { x: -1.6, z: 2.6, rotation: 15 }, { size: '24x24' })
  add('pen', { x: 2.2, z: 2.7, rotation: -30 })
})

export const SCENE_PRESETS: { key: string; label: string; scene: SceneComposition }[] = [
  { key: 'booth', label: 'Event booth', scene: EVENT_BOOTH_SCENE },
  { key: 'roadside', label: 'Roadside', scene: ROADSIDE_SCENE },
  { key: 'showcase', label: 'Showcase', scene: SHOWCASE_SCENE },
]

export const DEFAULT_SCENE = EVENT_BOOTH_SCENE
