import { ArtworkObject } from './ArtworkObject'
import { Canopy } from './Canopy'
import { BUILDER_CANOPY } from './canopyOptions'
import { Flag } from './Flag'
import { Pen } from './Pen'
import { RollUpBanner } from './RollUpBanner'
import { TableCover } from './TableCover'
import { YardSign } from './YardSign'
import { getSceneItemTransform, type SceneComposition, type SceneItem } from '../sceneComposer'

/** One piece in its own coordinates. Every model is built around the origin, standing on the ground. */
function SceneItemModel({ item, logo }: { item: SceneItem; logo: HTMLImageElement | null }) {
  switch (item.type) {
    case 'canopy':
      return <Canopy logo={logo} size={item.size} wallPanels={item.walls} profile={BUILDER_CANOPY} centerLegs={item.size === '10x20'} roofBranding />
    case 'flag':
      return <Flag position={[0, 0, 0]} side={item.side} shape={item.shape} size={item.size} />
    case 'table':
      return <TableCover size={item.size} />
    case 'banner':
      return <RollUpBanner />
    case 'yard':
      return <YardSign logo={logo} size={item.size} doubleSided={item.doubleSided} />
    case 'pen':
      return <Pen />
  }
}

/**
 * Renders whatever the composition lists. Each piece sits inside a group that
 * carries its placement, so the piece itself never needs to know where it
 * stands. Stable IDs keep React, the artwork store, and the printable faces in
 * step when pieces are added, moved, or removed.
 */
export function CompositeScene({ scene, logo }: { scene: SceneComposition; logo: HTMLImageElement | null }) {
  return (
    <group name="composite-scene">
      {scene.items.map((item) => {
        const { position, rotation } = getSceneItemTransform(item)
        return (
          <ArtworkObject key={item.id} id={`scene.${item.id}`}>
            <group position={position} rotation={[0, rotation, 0]}>
              <SceneItemModel item={item} logo={logo} />
            </group>
          </ArtworkObject>
        )
      })}
    </group>
  )
}
