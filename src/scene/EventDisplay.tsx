import { ArtworkObject } from './ArtworkObject'
import { Canopy, type WallMode } from './Canopy'
import type { TentSize } from './sizes'
import { getEventDisplayLayout } from './layout'
import { Flag } from './Flag'
import { TableCover } from './TableCover'

/** Each printable surface in the full kit has its own artwork. */
export function EventDisplay({
  logo,
  tentSize = '10x10',
  walls = 'none',
}: {
  logo: HTMLImageElement | null
  tentSize?: TentSize
  walls?: WallMode
}) {
  // Keep the table clear of the extra front leg on the wider frames.
  const { flagOffsetX, flagPositionZ, tablePositionZ } = getEventDisplayLayout(tentSize)

  return (
    <group>
      <ArtworkObject id="kit.canopy">
        <Canopy logo={logo} size={tentSize} walls={walls} />
      </ArtworkObject>

      <ArtworkObject id="kit.flag-left">
        <Flag size="12ft" position={[-flagOffsetX, 0, flagPositionZ]} side={-1} />
      </ArtworkObject>
      <ArtworkObject id="kit.flag-right">
        <Flag size="12ft" position={[flagOffsetX, 0, flagPositionZ]} side={1} />
      </ArtworkObject>

      {/* Table sits in front of the tent, facing the camera. */}
      <group position={[0, 0, tablePositionZ]}>
        <ArtworkObject id="kit.table">
          <TableCover />
        </ArtworkObject>
      </group>
    </group>
  )
}
